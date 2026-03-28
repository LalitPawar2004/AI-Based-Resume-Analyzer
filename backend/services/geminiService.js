const axios = require('axios');

class GeminiService {
    constructor(apiKey) {
        this.apiKey = apiKey;
        // Using Gemini 2.5 Flash for fast responses
        this.modelName = 'gemini-2.5-flash';
        this.apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${this.modelName}:generateContent`;
    }

    async analyzeResume(resumeText) {
        try {
            console.log('🔍 Analyzing resume with Gemini 2.5 Flash...');
            
            const prompt = `
            You are an expert resume reviewer. Analyze this resume and provide feedback in JSON format.
            
            Resume Text:
            ${resumeText}
            
            CRITICAL INSTRUCTIONS:
            1. Return COMPLETE, VALID JSON only
            2. The JSON must include ALL fields shown below
            3. Do NOT truncate or cut off the response
            4. Do NOT include any text before or after the JSON
            5. Do NOT use markdown or code blocks
            6. ALL property names MUST be in double quotes
            7. ALL strings MUST be in double quotes
            8. Ensure the JSON is complete and properly closed
            
            You MUST return EXACTLY this structure with ALL fields filled:
            {
                "score": 75,
                "strongPoints": [
                    "First strong point",
                    "Second strong point", 
                    "Third strong point",
                    "Fourth strong point",
                    "Fifth strong point"
                ],
                "weakPoints": [
                    "First weak point",
                    "Second weak point",
                    "Third weak point"
                ],
                "atsCompatibility": "Detailed explanation of ATS compatibility here...",
                "suggestions": [
                    "First suggestion",
                    "Second suggestion",
                    "Third suggestion"
                ]
            }
            
            Remember: The response must be a complete JSON object with all fields properly closed.
            `;

            const response = await axios.post(
                `${this.apiUrl}?key=${this.apiKey}`,
                {
                    contents: [{
                        parts: [{ text: prompt }]
                    }],
                    generationConfig: {
                        temperature: 0.2,
                        maxOutputTokens: 4096,
                    }
                },
                {
                    headers: {
                        'Content-Type': 'application/json',
                    }
                }
            );

            if (response.data && 
                response.data.candidates && 
                response.data.candidates[0] && 
                response.data.candidates[0].content && 
                response.data.candidates[0].content.parts && 
                response.data.candidates[0].content.parts[0]) {
                
                let textResponse = response.data.candidates[0].content.parts[0].text;
                console.log('Raw response received, length:', textResponse.length);
                
                // Clean the response - remove any markdown or code blocks
                textResponse = textResponse.replace(/```json\s*/g, '')
                                           .replace(/```\s*/g, '')
                                           .trim();
                
                // Find the complete JSON object
                const startIdx = textResponse.indexOf('{');
                if (startIdx === -1) {
                    throw new Error('No JSON object found in response');
                }
                
                // Find the matching closing brace
                let braceCount = 0;
                let endIdx = -1;
                
                for (let i = startIdx; i < textResponse.length; i++) {
                    if (textResponse[i] === '{') braceCount++;
                    if (textResponse[i] === '}') braceCount--;
                    
                    if (braceCount === 0) {
                        endIdx = i;
                        break;
                    }
                }
                
                if (endIdx === -1) {
                    throw new Error('Incomplete JSON response from Gemini');
                }
                
                // Extract the complete JSON
                const jsonStr = textResponse.substring(startIdx, endIdx + 1);
                
                try {
                    const analysis = JSON.parse(jsonStr);
                    
                    // Validate required fields
                    if (analysis.score === undefined || 
                        !Array.isArray(analysis.strongPoints) || 
                        !Array.isArray(analysis.weakPoints) || 
                        analysis.atsCompatibility === undefined || 
                        !Array.isArray(analysis.suggestions)) {
                        throw new Error('Missing required fields in JSON response');
                    }
                    
                    console.log('✅ Analysis complete');
                    return analysis;
                    
                } catch (parseError) {
                    console.error('Failed to parse JSON:', parseError.message);
                    throw new Error('Invalid JSON response from Gemini');
                }
                
            } else {
                throw new Error('Unexpected Gemini API response structure');
            }
            
        } catch (error) {
            console.error('❌ Gemini API Error:', error.message);
            // Re-throw the error - NO FALLBACK DATA
            throw new Error(`Gemini API failed: ${error.message}`);
        }
    }

    async matchWithJob(resumeText, jobDescription) {
        try {
            console.log('🔍 Matching resume with job using Gemini 2.5 Flash...');
            
            const prompt = `
            Compare this resume with the job description and provide analysis in JSON format.
            
            Resume:
            ${resumeText}
            
            Job Description:
            ${jobDescription}
            
            CRITICAL INSTRUCTIONS:
            1. Return COMPLETE, VALID JSON only
            2. The JSON must include ALL fields shown below
            3. Do NOT truncate or cut off the response
            4. Do NOT include any text before or after the JSON
            5. Do NOT use markdown or code blocks
            6. ALL property names MUST be in double quotes
            7. ALL strings MUST be in double quotes
            8. Ensure the JSON is complete and properly closed
            
            You MUST return EXACTLY this structure with ALL fields filled:
            {
                "matchScore": 75,
                "matchingSkills": [
                    "Skill 1",
                    "Skill 2",
                    "Skill 3"
                ],
                "missingSkills": [
                    "Skill 1",
                    "Skill 2",
                    "Skill 3"
                ],
                "improvementTips": [
                    "Tip 1",
                    "Tip 2", 
                    "Tip 3"
                ],
                "overallFeedback": "Detailed overall feedback here..."
            }
            
            Example of valid JSON:
            {
                "matchScore": 72,
                "matchingSkills": ["JavaScript", "React", "Node.js"],
                "missingSkills": ["TypeScript", "AWS", "Docker"],
                "improvementTips": [
                    "Learn TypeScript for better type safety",
                    "Get AWS certified for cloud skills",
                    "Build a full-stack project with authentication"
                ],
                "overallFeedback": "Good foundation in MERN stack. Focus on cloud and TypeScript."
            }
            
            Remember: ALL property names must be in double quotes. The response must be a complete JSON object with all fields properly closed.
            `;

            const response = await axios.post(
                `${this.apiUrl}?key=${this.apiKey}`,
                {
                    contents: [{
                        parts: [{ text: prompt }]
                    }],
                    generationConfig: {
                        temperature: 0.2,
                        maxOutputTokens: 4096,
                    }
                },
                {
                    headers: {
                        'Content-Type': 'application/json',
                    }
                }
            );

            if (response.data && 
                response.data.candidates && 
                response.data.candidates[0] && 
                response.data.candidates[0].content && 
                response.data.candidates[0].content.parts && 
                response.data.candidates[0].content.parts[0]) {
                
                let textResponse = response.data.candidates[0].content.parts[0].text;
                console.log('Raw match response received, length:', textResponse.length);
                
                // Clean the response
                textResponse = textResponse.replace(/```json\s*/g, '')
                                           .replace(/```\s*/g, '')
                                           .trim();
                
                // Find complete JSON object
                const startIdx = textResponse.indexOf('{');
                if (startIdx === -1) {
                    throw new Error('No JSON object found in response');
                }
                
                let braceCount = 0;
                let endIdx = -1;
                
                for (let i = startIdx; i < textResponse.length; i++) {
                    if (textResponse[i] === '{') braceCount++;
                    if (textResponse[i] === '}') braceCount--;
                    
                    if (braceCount === 0) {
                        endIdx = i;
                        break;
                    }
                }
                
                if (endIdx === -1) {
                    throw new Error('Incomplete JSON response from Gemini');
                }
                
                const jsonStr = textResponse.substring(startIdx, endIdx + 1);
                
                try {
                    const matchResult = JSON.parse(jsonStr);
                    
                    // Validate required fields
                    if (matchResult.matchScore === undefined || 
                        !Array.isArray(matchResult.matchingSkills) || 
                        !Array.isArray(matchResult.missingSkills) || 
                        !Array.isArray(matchResult.improvementTips) || 
                        matchResult.overallFeedback === undefined) {
                        throw new Error('Missing required fields in JSON response');
                    }
                    
                    console.log('✅ Match analysis complete');
                    return matchResult;
                    
                } catch (parseError) {
                    console.error('Failed to parse JSON:', parseError.message);
                    throw new Error('Invalid JSON response from Gemini');
                }
                
            } else {
                throw new Error('Unexpected Gemini API response structure');
            }
            
        } catch (error) {
            console.error('❌ Gemini API Error:', error.message);
            // Re-throw the error - NO FALLBACK DATA
            throw new Error(`Gemini API failed: ${error.message}`);
        }
    }
}

module.exports = GeminiService;