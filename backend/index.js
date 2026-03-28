const express = require("express");
const cors = require("cors");
const multer = require("multer");
const dotenv = require("dotenv");
const fs = require("fs");
const mammoth = require("mammoth");
const GeminiService = require("./services/geminiService");

// Use pdf.js version 2.x (CommonJS compatible)
const pdfjsLib = require('pdfjs-dist');

dotenv.config();
const geminiService = new GeminiService(process.env.GEMINI_API_KEY);
const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Ensure uploads folder exists
const uploadDir = "./uploads";
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

// File upload configuration
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, "uploads/");
    },
    filename: function (req, file, cb) {
        const cleanName = file.originalname.replace(/[^a-zA-Z0-9.]/g, '_');
        cb(null, Date.now() + "-" + cleanName);
    },
});

const upload = multer({
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
    fileFilter: (req, file, cb) => {
        const allowedTypes = [
            "application/pdf",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "text/plain",
        ];
        if (allowedTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error("Invalid file type. Only PDF, DOCX, and TXT are allowed."));
        }
    },
});

// Helper function to extract text from PDF using pdf.js
async function extractTextFromPDF(filePath) {
    try {
        console.log('📄 Processing PDF file with pdf.js...');
        
        // Read the PDF file
        const dataBuffer = fs.readFileSync(filePath);
        
        // Load the PDF document
        const loadingTask = pdfjsLib.getDocument({ data: dataBuffer });
        const pdfDocument = await loadingTask.promise;
        
        console.log(`PDF has ${pdfDocument.numPages} pages`);
        
        let fullText = '';
        
        // Extract text from each page
        for (let pageNum = 1; pageNum <= pdfDocument.numPages; pageNum++) {
            const page = await pdfDocument.getPage(pageNum);
            const textContent = await page.getTextContent();
            
            // Combine text items
            const pageText = textContent.items.map(item => item.str).join(' ');
            fullText += pageText + '\n';
            
            console.log(`Page ${pageNum} extracted: ${pageText.length} characters`);
        }
        
        console.log(`✅ PDF extracted total: ${fullText.length} characters`);
        
        if (fullText.length === 0) {
            throw new Error('No text could be extracted from this PDF. It might be a scanned document or image-based PDF.');
        }
        
        // Clean up the text
        const cleanText = fullText.replace(/\s+/g, ' ').trim();
        return cleanText;
        
    } catch (error) {
        console.error('PDF extraction error:', error);
        throw error;
    }
}

// Helper function to extract text from DOCX
async function extractTextFromDOCX(filePath) {
    try {
        console.log('📝 Processing DOCX file...');
        const result = await mammoth.extractRawText({ path: filePath });
        const text = result.value;
        console.log(`✅ DOCX extracted: ${text.length} characters`);
        return text;
    } catch (error) {
        console.error('DOCX extraction error:', error);
        throw error;
    }
}

// Helper function to extract text from TXT
async function extractTextFromTXT(filePath) {
    try {
        console.log('📃 Processing TXT file...');
        const text = fs.readFileSync(filePath, 'utf8');
        console.log(`✅ TXT extracted: ${text.length} characters`);
        return text;
    } catch (error) {
        console.error('TXT extraction error:', error);
        throw error;
    }
}

// Main extraction function
async function extractTextFromFile(filePath, mimetype) {
    try {
        if (mimetype === 'application/pdf') {
            return await extractTextFromPDF(filePath);
        }
        else if (mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
            return await extractTextFromDOCX(filePath);
        }
        else if (mimetype === 'text/plain') {
            return await extractTextFromTXT(filePath);
        }
        else {
            throw new Error(`Unsupported file format: ${mimetype}`);
        }
    } catch (error) {
        console.error('❌ File extraction error:', error);
        throw error;
    }
}

// Test route
app.get("/", (req, res) => {
    res.json({ message: "Resume Analyzer API is running!" });
});

// Analyze resume endpoint
app.post('/api/analyze-resume', upload.single('resume'), async (req, res) => {
    let filePath = null;
    
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }

        filePath = req.file.path;
        console.log('File received:', req.file.originalname);

        // Extract text from resume
        const resumeText = await extractTextFromFile(filePath, req.file.mimetype);
        
        if (!resumeText || resumeText.length < 50) {
            throw new Error('Could not extract enough text from the file');
        }

        console.log('Resume text extracted, length:', resumeText.length);
        console.log('First 200 chars:', resumeText.substring(0, 200));

        // Analyze with Gemini
        const analysis = await geminiService.analyzeResume(resumeText);

        // Clean up uploaded file
        if (filePath && fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
            console.log('🧹 Temporary file cleaned up');
        }

        res.json({
            success: true,
            data: analysis
        });

    } catch (error) {
        console.error('Analysis error:', error);
        
        // Clean up file if error occurs
        if (filePath && fs.existsSync(filePath)) {
            try {
                fs.unlinkSync(filePath);
                console.log('🧹 Temporary file cleaned up after error');
            } catch (cleanupError) {
                console.error('Cleanup error:', cleanupError);
            }
        }
        
        // Send actual error response
        res.status(500).json({ 
            success: false,
            error: 'Failed to analyze resume',
            message: error.message
        });
    }
});

// Job matching endpoint
app.post("/api/match-job", upload.single("resume"), async (req, res) => {
    let filePath = null;
    
    try {
        const { jobDescription } = req.body;

        if (!req.file) {
            return res.status(400).json({ error: "No file uploaded" });
        }

        if (!jobDescription) {
            return res.status(400).json({ error: "Job description is required" });
        }

        filePath = req.file.path;
        console.log("File received for matching:", req.file.originalname);

        // Extract text from resume
        const resumeText = await extractTextFromFile(filePath, req.file.mimetype);
        
        if (!resumeText || resumeText.length < 50) {
            throw new Error('Could not extract enough text from the file');
        }

        console.log('Resume text extracted for matching, length:', resumeText.length);

        // Match with job using Gemini
        const matchResult = await geminiService.matchWithJob(resumeText, jobDescription);

        // Clean up uploaded file
        if (filePath && fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
            console.log('🧹 Temporary file cleaned up');
        }

        res.json({
            success: true,
            data: matchResult,
        });
        
    } catch (error) {
        console.error("Matching error:", error);
        
        // Clean up file if error occurs
        if (filePath && fs.existsSync(filePath)) {
            try {
                fs.unlinkSync(filePath);
                console.log('🧹 Temporary file cleaned up after error');
            } catch (cleanupError) {
                console.error('Cleanup error:', cleanupError);
            }
        }
        
        // Send actual error response
        res.status(500).json({
            success: false,
            error: 'Failed to match with job',
            message: error.message
        });
    }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`✅ Server is running on http://localhost:${PORT}`);
    console.log(`📝 Test the API at http://localhost:${PORT}`);
    console.log(`📁 Uploads directory: ${uploadDir}`);
});

// Handle uncaught errors
process.on('uncaughtException', (error) => {
    console.error('Uncaught Exception:', error);
});

process.on('unhandledRejection', (error) => {
    console.error('Unhandled Rejection:', error);
});