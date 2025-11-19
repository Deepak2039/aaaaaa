import React, { useState, useRef } from 'react';
import { GoogleGenAI } from "@google/genai";

// Icons as simple SVG components to avoid external dependencies
const UploadIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-red-600 mb-4">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="17 8 12 3 7 8" />
    <line x1="12" y1="3" x2="12" y2="15" />
  </svg>
);

const FileIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-red-600">
    <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
    <polyline points="14 2 14 8 20 8" />
  </svg>
);

const CopyIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
    <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
  </svg>
);

const DownloadIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="7 10 12 15 17 10" />
    <line x1="12" y1="15" x2="12" y2="3" />
  </svg>
);

const LoaderIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="animate-spin">
    <path d="M21 12a9 9 0 1 1-6.219-8.56" />
  </svg>
);

const CheckIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

const RefreshIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
    <path d="M3 3v5h5" />
    <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
    <path d="M16 21h5v-5" />
  </svg>
);

export default function App() {
  const [file, setFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [extractedText, setExtractedText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  
  const inputRef = useRef<HTMLInputElement>(null);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndSetFile(e.dataTransfer.files[0]);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      validateAndSetFile(e.target.files[0]);
    }
  };

  const validateAndSetFile = (file: File) => {
    if (file.type !== "application/pdf") {
      setError("Please upload a valid PDF document.");
      setFile(null);
      return;
    }
    if (file.size > 20 * 1024 * 1024) { // 20MB limit
      setError("File size exceeds 20MB limit.");
      setFile(null);
      return;
    }
    setError("");
    setFile(file);
    setExtractedText("");
  };

  const fileToGenerativePart = async (file: File): Promise<{ inlineData: { data: string; mimeType: string } }> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result as string;
        // Remove data url part
        const base64Data = base64String.split(',')[1];
        resolve({
          inlineData: {
            data: base64Data,
            mimeType: file.type
          },
        });
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const handleExtract = async () => {
    if (!file) return;
    
    setIsLoading(true);
    setError("");
    setExtractedText("");

    try {
      const apiKey = process.env.API_KEY;
      if (!apiKey) {
        throw new Error("API Key not found in environment variables.");
      }

      const ai = new GoogleGenAI({ apiKey });
      
      const filePart = await fileToGenerativePart(file);
      
      const result = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: {
          parts: [
            filePart,
            { text: "Extract the Nepali text from this document." }
          ]
        },
        config: {
          systemInstruction: "You are a professional Nepali OCR engine. Your task is to extract all text from the provided PDF document exactly as it appears. The document is in the Nepali language. \n\nRules:\n1. Output ONLY the extracted Nepali text.\n2. Do not translate the text into English or any other language.\n3. Preserve the original paragraph structure and lists where possible.\n4. If there are images or charts, ignore them and focus only on the text.\n5. Do not add any introductory or concluding remarks."
        }
      });

      const text = result.text;
      if (text) {
        setExtractedText(text);
      } else {
        setError("No text could be extracted from this document.");
      }
    } catch (err: any) {
      console.error("Extraction error:", err);
      setError(err.message || "An error occurred during text extraction. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(extractedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const element = document.createElement("a");
    const file = new Blob([extractedText], { type: 'text/plain' });
    element.href = URL.createObjectURL(file);
    element.download = "nepali-extracted.txt";
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  const handleReset = () => {
    setFile(null);
    setExtractedText("");
    setError("");
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-red-700 rounded flex items-center justify-center text-white font-bold text-lg">
              ने
            </div>
            <h1 className="text-xl font-bold text-slate-800 tracking-tight">
              Nepali OCR Studio
            </h1>
          </div>
          <div className="text-sm text-slate-500 font-medium">
            Powered by Gemini 2.5 Flash
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-grow max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 h-[calc(100vh-8rem)]">
          
          {/* Left Column: Input */}
          <div className="flex flex-col gap-4 h-full">
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 flex flex-col h-full">
              <h2 className="text-lg font-semibold text-slate-800 mb-4 flex items-center gap-2">
                <span className="bg-slate-100 p-1 rounded">1</span> Upload Document
              </h2>
              
              {!file ? (
                <div 
                  className={`flex-grow border-2 border-dashed rounded-xl flex flex-col items-center justify-center p-8 transition-colors cursor-pointer ${dragActive ? "border-red-500 bg-red-50" : "border-slate-300 hover:border-red-400 hover:bg-slate-50"}`}
                  onDragEnter={handleDrag}
                  onDragLeave={handleDrag}
                  onDragOver={handleDrag}
                  onDrop={handleDrop}
                  onClick={() => inputRef.current?.click()}
                >
                  <UploadIcon />
                  <p className="text-slate-700 font-medium text-lg mb-2">
                    Drag & Drop PDF here
                  </p>
                  <p className="text-slate-500 text-sm mb-6">
                    or click to browse files
                  </p>
                  <button className="bg-slate-900 text-white px-6 py-2.5 rounded-lg font-medium hover:bg-slate-800 transition-colors shadow-sm">
                    Select PDF
                  </button>
                  <input 
                    ref={inputRef}
                    type="file" 
                    accept="application/pdf"
                    className="hidden"
                    onChange={handleChange}
                  />
                </div>
              ) : (
                <div className="flex-grow flex flex-col items-center justify-center p-8 border border-slate-200 rounded-xl bg-slate-50">
                  <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mb-4">
                    <FileIcon />
                  </div>
                  <p className="text-slate-900 font-semibold text-lg mb-1 text-center break-all max-w-xs">
                    {file.name}
                  </p>
                  <p className="text-slate-500 text-sm mb-6">
                    {(file.size / 1024 / 1024).toFixed(2)} MB
                  </p>
                  
                  <div className="flex gap-3">
                    <button 
                      onClick={handleReset}
                      className="px-4 py-2 text-slate-600 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 font-medium transition-colors"
                    >
                      Change File
                    </button>
                  </div>
                </div>
              )}

              <div className="mt-6">
                {error && (
                  <div className="mb-4 p-3 bg-red-50 text-red-700 text-sm rounded-lg border border-red-100 flex items-start gap-2">
                     <span>⚠️</span> {error}
                  </div>
                )}
                
                <button
                  onClick={handleExtract}
                  disabled={!file || isLoading}
                  className={`w-full py-3.5 px-4 rounded-lg font-bold text-white text-lg shadow-md flex items-center justify-center gap-2 transition-all
                    ${!file || isLoading 
                      ? "bg-slate-300 cursor-not-allowed" 
                      : "bg-red-700 hover:bg-red-800 hover:shadow-lg active:transform active:scale-[0.98]"
                    }`}
                >
                  {isLoading ? (
                    <>
                      <LoaderIcon />
                      Processing Document...
                    </>
                  ) : (
                    <>
                      Convert to Nepali Text
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Output */}
          <div className="flex flex-col gap-4 h-full">
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 flex flex-col h-full overflow-hidden">
              <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                <h2 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
                  <span className="bg-slate-100 p-1 rounded">2</span> Extracted Text
                </h2>
                <div className="flex items-center gap-2">
                   {extractedText && (
                     <>
                      <button 
                        onClick={handleCopy}
                        className="p-2 text-slate-600 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors flex items-center gap-1.5 text-sm font-medium"
                        title="Copy to clipboard"
                      >
                        {copied ? <CheckIcon /> : <CopyIcon />}
                        <span className="hidden sm:inline">{copied ? "Copied" : "Copy"}</span>
                      </button>
                      <button 
                        onClick={handleDownload}
                        className="p-2 text-slate-600 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors flex items-center gap-1.5 text-sm font-medium"
                        title="Download .txt"
                      >
                        <DownloadIcon />
                        <span className="hidden sm:inline">Download</span>
                      </button>
                     </>
                   )}
                </div>
              </div>
              
              <div className="flex-grow relative bg-white">
                {extractedText ? (
                  <textarea 
                    readOnly
                    value={extractedText}
                    className="w-full h-full p-6 text-lg leading-relaxed text-slate-800 font-nepali resize-none focus:outline-none custom-scrollbar"
                    style={{ lineHeight: '1.8' }}
                  />
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-400 p-8 text-center">
                    {isLoading ? (
                       <div className="flex flex-col items-center animate-pulse">
                         <div className="h-4 w-48 bg-slate-200 rounded mb-3"></div>
                         <div className="h-4 w-32 bg-slate-200 rounded mb-3"></div>
                         <div className="h-4 w-40 bg-slate-200 rounded"></div>
                         <p className="mt-6 text-sm font-medium text-slate-500">AI is analyzing the Nepali characters...</p>
                       </div>
                    ) : (
                      <>
                        <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mb-4">
                           <span className="text-3xl opacity-20">अ</span>
                        </div>
                        <p className="text-lg font-medium mb-1">Ready to Extract</p>
                        <p className="text-sm">Upload a PDF to see the Nepali text result here.</p>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Footer status bar */}
              <div className="bg-slate-50 px-4 py-2 border-t border-slate-100 text-xs text-slate-500 flex justify-between items-center">
                 <span>{extractedText ? `${extractedText.length} chars extracted` : "Waiting for input"}</span>
                 {extractedText && (
                   <button onClick={handleReset} className="text-red-600 hover:text-red-800 flex items-center gap-1">
                     <RefreshIcon /> Clear Result
                   </button>
                 )}
              </div>
            </div>
          </div>

        </div>
      </main>
    </div>
  );
}