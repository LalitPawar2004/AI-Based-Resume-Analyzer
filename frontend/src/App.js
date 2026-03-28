import React, { useState } from 'react';
import './App.css';

function App() {
    const [mode, setMode] = useState('analyze');
    const [file, setFile] = useState(null);
    const [jobDescription, setJobDescription] = useState('');
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState(null);
    const [error, setError] = useState('');

    const handleFileChange = (e) => {
        setFile(e.target.files[0]);
        setError('');
        setResult(null);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        if (!file) {
            setError('Please select a file');
            return;
        }

        if (mode === 'match' && !jobDescription.trim()) {
            setError('Please paste the job description');
            return;
        }

        setLoading(true);
        setError('');
        setResult(null);
        
        const formData = new FormData();
        formData.append('resume', file);
        
        if (mode === 'match') {
            formData.append('jobDescription', jobDescription);
        }

        try {
            const endpoint = mode === 'analyze' 
                ? 'http://localhost:5000/api/analyze-resume'
                : 'http://localhost:5000/api/match-job';

            const response = await fetch(endpoint, {
                method: 'POST',
                body: formData
            });

            const data = await response.json();

            if (response.ok && data.success) {
                setResult(data.data);
            } else {
                // Handle error response from backend
                setError(data.message || data.error || 'Something went wrong');
            }
        } catch (err) {
            setError('Failed to connect to server. Make sure it\'s running on port 5000.');
            console.error('Connection error:', err);
        } finally {
            setLoading(false);
        }
    };

    const resetForm = () => {
        setFile(null);
        setJobDescription('');
        setResult(null);
        setError('');
        // Reset file input
        const fileInput = document.querySelector('.file-input');
        if (fileInput) fileInput.value = '';
    };

    return (
        <div className="App">
            <header className="app-header">
                <h1>🎯 AI Resume Analyzer</h1>
                <p>Get intelligent feedback on your resume using Gemini AI</p>
            </header>

            <div className="mode-selector">
                <button 
                    className={`mode-btn ${mode === 'analyze' ? 'active' : ''}`}
                    onClick={() => {
                        setMode('analyze');
                        resetForm();
                    }}
                >
                    📄 Analyze Resume
                </button>
                <button 
                    className={`mode-btn ${mode === 'match' ? 'active' : ''}`}
                    onClick={() => {
                        setMode('match');
                        resetForm();
                    }}
                >
                    💼 Match with Job
                </button>
            </div>

            <div className="main-content">
                {!result ? (
                    <form onSubmit={handleSubmit} className="upload-form">
                        {mode === 'match' && (
                            <div className="form-group">
                                <label>Job Description:</label>
                                <textarea
                                    value={jobDescription}
                                    onChange={(e) => setJobDescription(e.target.value)}
                                    placeholder="Paste the job description here..."
                                    rows="6"
                                    required={mode === 'match'}
                                />
                            </div>
                        )}

                        <div className="form-group">
                            <label>Upload Resume (PDF, DOCX, or TXT):</label>
                            <input
                                type="file"
                                accept=".pdf,.docx,.txt"
                                onChange={handleFileChange}
                                className="file-input"
                            />
                            {file && (
                                <p className="file-name">📎 Selected: {file.name}</p>
                            )}
                        </div>

                        {error && (
                            <div className="error-message">
                                <strong>Error:</strong> {error}
                            </div>
                        )}

                        <button 
                            type="submit" 
                            disabled={loading}
                            className="submit-btn"
                        >
                            {loading ? (
                                <>
                                    <span className="spinner-small"></span>
                                    Processing...
                                </>
                            ) : (
                                mode === 'analyze' ? 'Analyze Resume' : 'Match with Job'
                            )}
                        </button>
                    </form>
                ) : (
                    <button onClick={resetForm} className="new-analysis-btn">
                        ← New Analysis
                    </button>
                )}

                {loading && (
                    <div className="loading">
                        <div className="spinner"></div>
                        <p>Processing your resume with Gemini AI...</p>
                        <small>This may take a few seconds</small>
                    </div>
                )}

                {result && mode === 'analyze' && (
                    <div className="result">
                        <h2>Analysis Results</h2>
                        
                        <div className="score-card">
                            <div className="score-circle">
                                <span className="score-number">{result.score}</span>
                                <span className="score-label">/100</span>
                            </div>
                            <h3>Resume Score</h3>
                        </div>

                        <div className="feedback-grid">
                            <div className="feedback-section good">
                                <h4>✅ Strong Points</h4>
                                <ul>
                                    {result.strongPoints.map((point, i) => (
                                        <li key={i}>{point}</li>
                                    ))}
                                </ul>
                            </div>

                            <div className="feedback-section weak">
                                <h4>❌ Areas for Improvement</h4>
                                <ul>
                                    {result.weakPoints.map((point, i) => (
                                        <li key={i}>{point}</li>
                                    ))}
                                </ul>
                            </div>

                            <div className="feedback-section suggestions">
                                <h4>💡 Actionable Suggestions</h4>
                                <ul>
                                    {result.suggestions.map((suggestion, i) => (
                                        <li key={i}>{suggestion}</li>
                                    ))}
                                </ul>
                            </div>

                            <div className="feedback-section ats">
                                <h4>📊 ATS Compatibility</h4>
                                <p>{result.atsCompatibility}</p>
                            </div>
                        </div>
                    </div>
                )}

                {result && mode === 'match' && (
                    <div className="result">
                        <h2>Job Match Results</h2>
                        
                        <div className="score-card">
                            <div className="score-circle">
                                <span className="score-number">{result.matchScore}</span>
                                <span className="score-label">%</span>
                            </div>
                            <h3>Match Score</h3>
                        </div>

                        <div className="match-details">
                            <div className="match-section">
                                <h4>✅ Matching Skills</h4>
                                {result.matchingSkills.length > 0 ? (
                                    <div className="skills-tags">
                                        {result.matchingSkills.map((skill, i) => (
                                            <span key={i} className="skill-tag good">{skill}</span>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="no-skills">No matching skills found</p>
                                )}
                            </div>

                            <div className="match-section">
                                <h4>⚠️ Missing Skills</h4>
                                {result.missingSkills.length > 0 ? (
                                    <div className="skills-tags">
                                        {result.missingSkills.map((skill, i) => (
                                            <span key={i} className="skill-tag missing">{skill}</span>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="no-skills">No missing skills - great match!</p>
                                )}
                            </div>

                            <div className="match-section">
                                <h4>🎯 Improvement Tips</h4>
                                <ul>
                                    {result.improvementTips.map((tip, i) => (
                                        <li key={i}>{tip}</li>
                                    ))}
                                </ul>
                            </div>

                            <div className="match-section overall">
                                <h4>📝 Overall Feedback</h4>
                                <p>{result.overallFeedback}</p>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

export default App;