// api/scan-card.js
export default async function handler(req, res) {
    if (req.method !== "POST") {
        return res.status(405).json({ error: "Method not allowed" });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
        return res.status(500).json({ error: "Chưa cấu hình GEMINI_API_KEY trên Vercel" });
    }

    try {
        const { imageBase64, mimeType = "image/jpeg" } = req.body;
        if (!imageBase64) {
            return res.status(400).json({ error: "Thiếu dữ liệu ảnh" });
        }

        const prompt = `Trích xuất thông tin từ ảnh danh thiếp này và CHỈ trả về JSON hợp lệ (không markdown):
{
  "full_name": "Họ và tên",
  "company": "Tên công ty",
  "job_title": "Chức vụ",
  "phone": "1 số di động chính",
  "email": "Email",
  "address": "Địa chỉ"
}
Trường nào không có thì để "".`;

        // Thử lần lượt các model để tránh lỗi quá tải / timeout trên Vercel
        const models = ["gemini-3.8-flash", "gemini-2.5-flash"];
        let lastError = "";

        for (const model of models) {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 8000); // tối đa 8s mỗi model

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
                                    { text: prompt },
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
                clearTimeout(timeoutId);

                const data = await response.json();
                if (!response.ok) {
                    lastError = data.error?.message || `Lỗi ${model}`;
                    continue; // thử model tiếp theo
                }

                const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
                const parsed = JSON.parse(rawText);
                return res.status(200).json({ data: parsed, model });
            } catch (err) {
                clearTimeout(timeoutId);
                lastError = err.name === "AbortError" ? `Hết thời gian chờ (${model})` : err.message;
            }
        }

        return res.status(503).json({ error: lastError || "Hệ thống AI đang bận, vui lòng thử lại." });
    } catch (err) {
        return res.status(500).json({ error: "Lỗi xử lý ảnh: " + err.message });
    }
}
