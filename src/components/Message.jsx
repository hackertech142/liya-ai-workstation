import React, { useState, useRef, useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Bot, Volume2, Square, Download, Sparkles, ChevronDown, ChevronRight, HelpCircle, Send, Check } from 'lucide-react';

import ChartRenderer from './ChartRenderer';
import { speakText, stopSpeech } from '../utils/speechUtils';
import { exportReport } from '../utils/exportUtils';

const API_BASE = import.meta.env.VITE_BACKEND_URL || '';

const Message = ({ role, content, images, fileName, onSpeaking, isPicoMode, isThinking, onSelectOption }) => {
    const isUser = role === 'user';
    const [isSpeaking, setIsSpeaking] = useState(false);
    const [isExporting, setIsExporting] = useState(false);
    const [showThinking, setShowThinking] = useState(false);
    const [selectedOption, setSelectedOption] = useState(null);
    const [customOption, setCustomOption] = useState('');
    const [multiAnswers, setMultiAnswers] = useState({});
    const [multiCustom, setMultiCustom] = useState({});
    const messageRef = useRef(null);

    // Memoized content processing
    const { chartData, directImages, askUserData, reasoning, cleanContent, isAutomated, isSystem } = useMemo(() => {
        let currentChartData = null;
        let currentDirectImages = [];
        let currentAskUserData = null;
        let currentReasoning = null;
        let processedContent = content || "";
        const automated = content && typeof content === 'string' && content.trim().startsWith('[AUTOMATED ACTION');
        const system = role === 'system' || (content && typeof content === 'string' && content.includes('SYSTEM ONLINE'));

        try {
            const chartMatch = processedContent.match(/\[CHART_DATA:\s*(\{[\s\S]*?\})\s*\]/);
            if (chartMatch) {
                try {
                    currentChartData = JSON.parse(chartMatch[1].trim());
                    processedContent = processedContent.replace(chartMatch[0], '').trim();
                } catch (e) {}
            }

            const askStartMatch = processedContent.match(/\[ASK_USER:\s*/i);
            if (askStartMatch) {
                const tagStart = askStartMatch.index;
                const jsonStart = processedContent.indexOf('{', tagStart);
                if (jsonStart !== -1) {
                    let depth = 0;
                    let inString = false;
                    let escaped = false;
                    let jsonEnd = -1;
                    for (let i = jsonStart; i < processedContent.length; i++) {
                        const ch = processedContent[i];
                        if (escaped) { escaped = false; continue; }
                        if (ch === '\\' && inString) { escaped = true; continue; }
                        if (ch === '"') { inString = !inString; continue; }
                        if (!inString) {
                            if (ch === '{') depth++;
                            else if (ch === '}') {
                                depth--;
                                if (depth === 0) { jsonEnd = i; break; }
                            }
                        }
                    }

                    if (jsonEnd !== -1) {
                        const rawJson = processedContent.slice(jsonStart, jsonEnd + 1);
                        const afterJson = processedContent.slice(jsonEnd + 1);
                        const closeBracketMatch = afterJson.match(/^\s*\]/);
                        const fullTagEnd = closeBracketMatch ? jsonEnd + 1 + closeBracketMatch[0].length : jsonEnd + 1;
                        try {
                            const parsedAsk = JSON.parse(rawJson);
                            if (parsedAsk && Array.isArray(parsedAsk.questions) && parsedAsk.questions.length > 0) {
                                currentAskUserData = { questions: parsedAsk.questions };
                            } else if (parsedAsk && parsedAsk.question && Array.isArray(parsedAsk.options)) {
                                currentAskUserData = parsedAsk;
                            }
                            processedContent = (processedContent.slice(0, tagStart) + processedContent.slice(fullTagEnd)).trim();
                        } catch (e) {}
                    } else {
                        // Hide incomplete streaming [ASK_USER: ... tag until closing brace arrives
                        processedContent = processedContent.slice(0, tagStart).trim();
                    }
                }
            }

            const imageRegex = /\[\s*DIRECT_IMAGE:\s*([^|]+?)\s*\|\s*([^\]]+?)\s*\]/gi;
            let match;
            while ((match = imageRegex.exec(processedContent)) !== null) {
                const rawUrl = match[1].trim();
                const safeUrl = rawUrl.replace(/\s+/g, '');
                currentDirectImages.push({ url: safeUrl, caption: match[2].trim() });
            }
            processedContent = processedContent.replace(/\[\s*DIRECT_IMAGE:\s*([^|]+?)\s*\|\s*([^\]]+?)\s*\]/gi, '').trim();
            processedContent = processedContent.replace(/!\[.*?\]\(\s*\)/g, '').trim();

            const thinkRegex = /<think>([\s\S]*?)(?:<\/think>|$)/gi;
            let thinkMatch;
            let thinkText = "";
            while ((thinkMatch = thinkRegex.exec(processedContent)) !== null) {
                thinkText += thinkMatch[1].trim() + "\n";
            }
            if (thinkText) {
                currentReasoning = thinkText.trim();
                processedContent = processedContent.replace(/<think>[\s\S]*?(?:<\/think>|$)/gi, '').trim();
            }

            if (automated) {
                processedContent = processedContent.trim().replace(/^\[AUTOMATED ACTION.*?\]:\s*/, '🤖 **Liya Automation initiated:** ');
            }

            // Prepend Canvas indicator while preserving the code block for viewing/copying
            processedContent = processedContent.replace(
                /(```(?:html|xml)?\s*[\s\S]*?(?:<!DOCTYPE html|<html|<svg)[\s\S]*?(?:```|<\/html>|<\/svg>|$))/gi,
                `\n\n🖥️ **[Canvas Interactive Visual Loaded]**\n*Maine side panel (Canvas) par is visual render ko load kar diya hai.*\n\n$1`
            );
        } catch (err) {}

        return {
            chartData: currentChartData,
            directImages: currentDirectImages,
            askUserData: currentAskUserData,
            reasoning: currentReasoning,
            cleanContent: processedContent,
            isAutomated: automated,
            isSystem: system
        };
    }, [content, role]);

    return (
        <div className={`flex w-full mb-6 ${(isAutomated || isSystem) ? 'justify-center' : isUser ? 'justify-end' : 'justify-start'}`}>
            {(isAutomated || isSystem) ? (
                <div className={`px-4 py-2 flex flex-col items-center text-center transition-all w-full
                    ${content.includes('SYSTEM ONLINE')
                        ? 'bg-transparent text-gray-500'
                        : `rounded-xl max-w-2xl border ${content.includes('❌') || content.includes('failed') || content.includes('Error') || content.includes('⚠️')
                            ? 'bg-red-50 border-red-200 text-red-700'
                            : content.includes('✅') || content.includes('successfully') || content.includes('Stored')
                                ? 'bg-green-50 border-green-200 text-green-700'
                                : 'bg-gray-50 border-gray-200 text-gray-700'
                        }`
                    }
                `}>
                    <div ref={messageRef} className="system-message prose prose-sm flex flex-col items-center text-inherit">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                            {cleanContent || (reasoning ? '' : (content || ''))}
                        </ReactMarkdown>
                    </div>
                </div>
            ) : (
                <div className={`flex max-w-[85%] ${isUser ? 'flex-row-reverse' : 'flex-row'} items-start gap-4 w-full`}>
                    {!isUser && (
                        <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 border border-gray-200 shadow-sm bg-white text-gray-800">
                            <Bot size={18} />
                        </div>
                    )}

                    <div className={`flex flex-col flex-1 min-w-0 ${isUser ? 'items-end' : 'items-start'}`}>
                        {isUser && images && images.length > 0 && (
                            <div className="mb-3">
                                {images.map((imgBase64, i) => (
                                    <img
                                        key={i}
                                        src={`data:image/jpeg;base64,${imgBase64}`}
                                        alt="Uploaded content"
                                        className="max-w-full rounded-xl border border-gray-200 shadow-sm object-contain"
                                        style={{ maxHeight: '300px' }}
                                    />
                                ))}
                            </div>
                        )}
                        {isUser && fileName && (
                            <div className="mb-3 flex items-center gap-2 px-4 py-2 bg-gray-100 rounded-2xl w-fit">
                                <span className="text-gray-700 text-sm">📄 {fileName}</span>
                            </div>
                        )}

                        {!isUser && directImages.length > 0 && (
                            <div className="mb-3 space-y-3 w-full">
                                {directImages.map((img, i) => {
                                    const isExternal = img.url.startsWith('http') && !img.url.includes('localhost') && !img.url.includes('127.0.0.1');
                                    const displayUrl = isExternal ? `${API_BASE}/api/proxy/image?url=${encodeURIComponent(img.url)}` : img.url;
                                    return (
                                        <div key={i} className="flex flex-col gap-1 relative group w-fit">
                                            <img
                                                src={displayUrl}
                                                alt={img.caption}
                                                className="max-w-full rounded-xl border border-gray-200 shadow-sm object-contain"
                                                style={{ maxHeight: '400px' }}
                                                referrerPolicy="no-referrer"
                                                onError={(e) => {
                                                    if (!e.target.dataset.fallback && img.url) {
                                                        e.target.dataset.fallback = 'true';
                                                        e.target.src = `https://images.weserv.nl/?url=${encodeURIComponent(img.url)}`;
                                                    }
                                                }}
                                            />
                                            <button
                                                onClick={async (e) => {
                                                    e.preventDefault();
                                                    try {
                                                        const res = await fetch(displayUrl);
                                                        const blob = await res.blob();
                                                        const objectUrl = URL.createObjectURL(blob);
                                                        const a = document.createElement('a');
                                                        a.href = objectUrl;
                                                        a.download = (img.caption || 'image').replace(/[^a-z0-9]/gi, '_').toLowerCase() + '.jpg';
                                                        document.body.appendChild(a);
                                                        a.click();
                                                        document.body.removeChild(a);
                                                        URL.revokeObjectURL(objectUrl);
                                                    } catch (err) {
                                                        window.open(displayUrl, '_blank');
                                                    }
                                                }}
                                                className="absolute top-2 right-2 p-2 bg-black/60 text-white rounded-full transition-all hover:bg-black/80 backdrop-blur-sm shadow-md"
                                                title="Download Image"
                                            >
                                                <Download size={16} />
                                            </button>
                                            <span className="text-gray-500 text-xs italic w-full block">{img.caption}</span>
                                        </div>
                                    );
                                })}
                            </div>
                        )}

                        {!isUser && (isThinking || reasoning) && (
                            <div className="mb-2 w-full">
                                <button
                                    type="button"
                                    onClick={() => setShowThinking((prev) => !prev)}
                                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-gray-100 hover:bg-gray-200/80 border border-gray-200 text-xs font-medium text-gray-700 transition-all"
                                >
                                    <Sparkles
                                        size={14}
                                        className={isThinking && !cleanContent ? 'text-indigo-600 animate-pulse' : 'text-indigo-500'}
                                    />
                                    <span>{isThinking && !cleanContent ? 'Thinking...' : 'Show thinking'}</span>
                                    {showThinking ? <ChevronDown size={14} className="text-gray-500" /> : <ChevronRight size={14} className="text-gray-500" />}
                                </button>

                                {showThinking && (
                                    <div className="mt-2 p-3.5 rounded-2xl bg-gray-50 border border-gray-200 text-xs text-gray-600 leading-relaxed whitespace-pre-wrap max-h-64 overflow-y-auto">
                                        {reasoning || 'Analyzing your request and routing to the model...'}
                                    </div>
                                )}
                            </div>
                        )}

                        <div className={`${isUser ? 'bg-[#f4f4f4] text-gray-800 rounded-3xl px-5 py-3 w-fit max-w-full' : 'text-gray-800 w-full'}`}>
                            <div ref={messageRef} className={`prose prose-p:my-1 prose-pre:my-2 prose-sm md:prose-base leading-relaxed text-gray-800 max-w-none`}>
                                <ReactMarkdown
                                    remarkPlugins={[remarkGfm]}
                                    components={{
                                        img: ({ node, src, alt, ...props }) => {
                                            const isExternal = src && src.startsWith('http') && !src.includes('localhost') && !src.includes('127.0.0.1');
                                            const displayUrl = isExternal ? `${API_BASE}/api/proxy/image?url=${encodeURIComponent(src)}` : src;
                                            return (
                                                <img
                                                    {...props}
                                                    src={displayUrl}
                                                    alt={alt || ""}
                                                    className="max-w-full rounded-xl my-3 border border-gray-200 shadow-sm object-contain"
                                                    style={{ maxHeight: '400px' }}
                                                    referrerPolicy="no-referrer"
                                                    onError={(e) => {
                                                        if (!e.target.dataset.fallback && src) {
                                                            e.target.dataset.fallback = 'true';
                                                            e.target.src = `https://images.weserv.nl/?url=${encodeURIComponent(src)}`;
                                                        }
                                                    }}
                                                />
                                            );
                                        },
                                        table: (props) => <div className="overflow-x-auto my-4"><table {...props} className="w-full text-left border-collapse" /></div>,
                                        th: (props) => <th {...props} className="border-b border-gray-300 p-2 text-gray-700 font-semibold" />,
                                        td: (props) => <td {...props} className="border-b border-gray-200 p-2 text-gray-700" />
                                    }}
                                >
                                    {cleanContent || (reasoning ? '' : (content || ''))}
                                </ReactMarkdown>
                            </div>
                        </div>

                        {!isUser && askUserData && (
                            <div className="mt-3 w-full max-w-xl bg-white border border-indigo-200 rounded-2xl p-4 shadow-sm space-y-4">
                                {(() => {
                                    const questionList = Array.isArray(askUserData.questions)
                                        ? askUserData.questions
                                        : [{ question: askUserData.question, options: askUserData.options, multiSelect: !!askUserData.multiSelect }];
                                    const isWizard = questionList.length > 1 || !!questionList[0]?.multiSelect;

                                    const toggleOption = (qIdx, opt, isMulti) => {
                                        if (selectedOption) return;
                                        if (!isWizard) {
                                            setSelectedOption(opt);
                                            const qText = (questionList[qIdx]?.question || '').trim();
                                            const contextualAnswer = qText ? `${qText} → ${opt}` : opt;
                                            if (onSelectOption) onSelectOption(contextualAnswer);
                                            return;
                                        }
                                        setMultiAnswers((prev) => {
                                            const current = prev[qIdx] || [];
                                            if (isMulti) {
                                                const exists = current.includes(opt);
                                                return { ...prev, [qIdx]: exists ? current.filter((x) => x !== opt) : [...current, opt] };
                                            }
                                            return { ...prev, [qIdx]: [opt] };
                                        });
                                    };

                                    const handleWizardSubmit = (e) => {
                                        e?.preventDefault();
                                        if (selectedOption) return;
                                        const lines = questionList.map((q, qIdx) => {
                                            const picked = [...(multiAnswers[qIdx] || [])];
                                            const customTxt = (multiCustom[qIdx] || '').trim();
                                            if (customTxt) picked.push(customTxt);
                                            if (picked.length === 0) return null;
                                            return `${qIdx + 1}. ${q.question} → ${picked.join(', ')}`;
                                        }).filter(Boolean);

                                        if (lines.length === 0) return;
                                        const finalAnswer = lines.join('\n');
                                        setSelectedOption(finalAnswer);
                                        if (onSelectOption) onSelectOption(finalAnswer);
                                    };

                                    const hasAnyWizardAnswer = questionList.some((_, qIdx) =>
                                        (multiAnswers[qIdx] && multiAnswers[qIdx].length > 0) || (multiCustom[qIdx] || '').trim().length > 0
                                    );

                                    return (
                                        <>
                                            {questionList.map((q, qIdx) => (
                                                <div key={qIdx} className={qIdx > 0 ? 'pt-3 border-t border-gray-100 space-y-2.5' : 'space-y-2.5'}>
                                                    <div className="flex items-start gap-2.5">
                                                        <div className="w-6 h-6 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0 mt-0.5">
                                                            <HelpCircle size={15} />
                                                        </div>
                                                        <div className="flex-1">
                                                            <p className="text-sm font-semibold text-slate-800 leading-snug">
                                                                {questionList.length > 1 ? `${qIdx + 1}. ` : ''}{q.question}
                                                            </p>
                                                            {q.multiSelect && (
                                                                <span className="text-[10px] text-indigo-600 font-medium">Select one or more</span>
                                                            )}
                                                        </div>
                                                    </div>

                                                    <div className="flex flex-wrap gap-2">
                                                        {(q.options || []).map((opt, i) => {
                                                            const isSelected = isWizard
                                                                ? (multiAnswers[qIdx] || []).includes(opt)
                                                                : selectedOption === opt;
                                                            return (
                                                                <button
                                                                    key={i}
                                                                    type="button"
                                                                    disabled={!!selectedOption}
                                                                    onClick={() => toggleOption(qIdx, opt, !!q.multiSelect)}
                                                                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all flex items-center gap-1.5 ${
                                                                        isSelected
                                                                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                                                                            : selectedOption
                                                                                ? 'bg-gray-50 text-gray-400 border-gray-200 cursor-default'
                                                                                : 'bg-gray-50 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 border-gray-200 hover:border-indigo-300'
                                                                    }`}
                                                                >
                                                                    {isSelected && <Check size={13} />}
                                                                    <span>{opt}</span>
                                                                </button>
                                                            );
                                                        })}
                                                    </div>

                                                    {!selectedOption && isWizard && (
                                                        <input
                                                            type="text"
                                                            value={multiCustom[qIdx] || ''}
                                                            onChange={(e) => setMultiCustom((prev) => ({ ...prev, [qIdx]: e.target.value }))}
                                                            placeholder="Ya custom jawab likhein (optional)..."
                                                            className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
                                                        />
                                                    )}
                                                </div>
                                            ))}

                                            {!selectedOption && !isWizard && (
                                                <form
                                                    onSubmit={(e) => {
                                                        e.preventDefault();
                                                        const trimmed = customOption.trim();
                                                        if (!trimmed) return;
                                                        setSelectedOption(trimmed);
                                                        const qText = (questionList[0]?.question || '').trim();
                                                        const contextualAnswer = qText ? `${qText} → ${trimmed}` : trimmed;
                                                        if (onSelectOption) onSelectOption(contextualAnswer);
                                                    }}
                                                    className="flex items-center gap-2 pt-1"
                                                >
                                                    <input
                                                        type="text"
                                                        value={customOption}
                                                        onChange={(e) => setCustomOption(e.target.value)}
                                                        placeholder="Ya apna custom jawab likhein..."
                                                        className="flex-1 bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
                                                    />
                                                    <button
                                                        type="submit"
                                                        disabled={!customOption.trim()}
                                                        className="p-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-40 transition-colors"
                                                        title="Send"
                                                    >
                                                        <Send size={13} />
                                                    </button>
                                                </form>
                                            )}

                                            {!selectedOption && isWizard && (
                                                <div className="flex justify-end pt-2 border-t border-gray-100">
                                                    <button
                                                        type="button"
                                                        onClick={handleWizardSubmit}
                                                        disabled={!hasAnyWizardAnswer}
                                                        className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm disabled:opacity-40 transition-all"
                                                    >
                                                        <Send size={13} />
                                                        <span>Submit Answers</span>
                                                    </button>
                                                </div>
                                            )}
                                        </>
                                    );
                                })()}
                            </div>
                        )}

                        {!isUser && (
                            <div className="mt-2 flex items-center justify-start gap-2">
                                <button
                                    onClick={() => {
                                        if (isSpeaking) {
                                            stopSpeech();
                                            setIsSpeaking(false);
                                            if (onSpeaking) onSpeaking(false);
                                        } else {
                                            const storedVoice = localStorage.getItem('PREFERRED_VOICE');
                                            speakText(cleanContent, storedVoice,
                                                () => {
                                                    setIsSpeaking(false);
                                                    if (onSpeaking) onSpeaking(false);
                                                },
                                                () => {
                                                    setIsSpeaking(true);
                                                    if (onSpeaking) onSpeaking(true);
                                                }
                                            );
                                        }
                                    }}
                                    className="p-1.5 text-gray-400 hover:text-gray-600 rounded transition-colors"
                                    title={isSpeaking ? "Stop Speaking" : "Read Aloud"}
                                >
                                    {isSpeaking ? <Square size={16} fill="currentColor" /> : <Volume2 size={16} />}
                                </button>
                            </div>
                        )}
                        {!isUser && chartData && (
                            <div className="mt-4 w-full max-w-lg">
                                <ChartRenderer type={chartData.type} data={chartData.data} title={chartData.title} />
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default React.memo(Message);
