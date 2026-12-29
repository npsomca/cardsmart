// api/scan-card.js (Vercel Serverless Function)
// Hỗ trợ fallback: Gemini 3.8 Flash -> Gemini 2.5 Flash -> OpenAI gpt-4o-mini

const PROMPT = `Bạn là chuyên gia đọc danh thiếp (business card) tiếng Việt và tiếng Anh.
Hãy trích xuất thông tin từ ảnh danh thiếp này và CHỈ trả về JSON hợp lệ theo đúng cấu trúc sau (không thêm markdown, không giải thích):
{
  "full_name": "Họ và tên người trên card",
  "company": "Tên công ty / tổ chức",
  "job_title": "Chức vụ",
  "phone": "Số điện thoại (chỉ lấy 1 số di động chính nếu có nhiều số)",
  "email": "Địa chỉ email",
  "address": "Địa chỉ công ty"
}
Nếu trường nào không có trên ảnh thì để chuỗi rỗng "".`;

async function callGemini(model, apiKey, imageBase64, mimeType) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 7000); // tối đa 7s

    try {
        const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
            {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                signal: controller.signal,
                body: JSON.stringify({
                    contents: [{
                        parts: [
                            { text: PROMPT },
                            { inline_data: { mime_type: mimeType, data: imageBase64 } }
                        ]
                    }],
                    generationConfig: {
                        temperature: 0.1,
                        responseMimeType: "application/json"
                    }
                })
            }
        );

        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.error?.message || `Lỗi ${model}`);
        }

        const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
        return JSON.parse(rawText);
    } finally {
        clearTimeout(timeoutId);
    }
}

async function callOpenAI(apiKey, imageBase64, mimeType) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 9000); // tối đa 9s

    try {
        const response = await fetch("https://api.openai.com/v1/chat/completions", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${apiKey}`
            },
            signal: controller.signal,
            body: JSON.stringify({
                model: "gpt-4o-mini",
                temperature: 0.1,
                response_format: { type: "json_object" },
                messages: [
                    {
                        role: "user",
                        content: [
                            { type: "text", text: PROMPT },
                            {
                                type: "image_url",
                                image_url: {
                                    url: `data:${mimeType};base64,${imageBase64}`,
                                    detail: "high"
                                }
                            }
                        ]
                    }
                ]
            })
        });

        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.error?.message || "Lỗi OpenAI gpt-4o-mini");
        }

        const rawText = data.choices?.[0]?.message?.content || "{}";
        return JSON.parse(rawText);
    } finally {
        clearTimeout(timeoutId);
    }
}

export default async function handler(req, res) {
    if (req.method !== "POST") {
        return res.status(405).json({ error: "Method not allowed" });
    }

    const geminiKey = process.env.GEMINI_API_KEY;
    const openaiKey = process.env.OPENAI_API_KEY;

    if (!geminiKey && !openaiKey) {
        return res.status(500).json({ error: "Chưa cấu hình GEMINI_API_KEY hoặc OPENAI_API_KEY trên Vercel" });
    }

    try {
        const { imageBase64, mimeType = "image/jpeg" } = req.body;
        if (!imageBase64) {
            return res.status(400).json({ error: "Thiếu dữ liệu ảnh" });
        }

        const errors = [];

        // 1. Thử các model Gemini trước
        if (geminiKey) {
            const geminiModels = ["gemini-3.8-flash", "gemini-2.5-flash"];
            for (const model of geminiModels) {
                try {
                    const parsed = await callGemini(model, geminiKey, imageBase64, mimeType);
                    return res.status(200).json({ data: parsed, provider: model });
                } catch (err) {
                    const msg = err.name === "AbortError" ? `Timeout (${model})` : err.message;
                    errors.push(`${model}: ${msg}`);
                }
            }
        }

        // 2. Nếu Gemini lỗi/quá tải -> Fallback sang OpenAI (gpt-4o-mini)
        if (openaiKey) {
            try {
                const parsed = await callOpenAI(openaiKey, imageBase64, mimeType);
                return res.status(200).json({ data: parsed, provider: "gpt-4o-mini" });
            } catch (err) {
                const msg = err.name === "AbortError" ? "Timeout (gpt-4o-mini)" : err.message;
                errors.push(`gpt-4o-mini: ${msg}`);
            }
        }

        return res.status(503).json({
            error: "Tất cả AI đều đang bận. Vui lòng thử lại sau ít giây.",
            details: errors
        });
    } catch (err) {
        return res.status(500).json({ error: "Lỗi xử lý ảnh: " + err.message });
    }
}
