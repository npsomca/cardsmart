// api/scan-card.js (Vercel Serverless Function)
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

        const prompt = `Bạn là chuyên gia đọc danh thiếp (business card) tiếng Việt và tiếng Anh.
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

        const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
            {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    contents: [
                        {
                            parts: [
                                { text: prompt },
                                {
                                    inline_data: {
                                        mime_type: mimeType,
                                        data: imageBase64
                                    }
                                }
                            ]
                        }
                    ],
                    generationConfig: {
                        temperature: 0.1,
                        responseMimeType: "application/json"
                    }
                })
            }
        );

        const data = await response.json();
        if (!response.ok) {
            return res.status(response.status).json({ error: data.error?.message || "Lỗi gọi Gemini API" });
        }

        const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
        const parsed = JSON.parse(rawText);
        return res.status(200).json({ data: parsed });
    } catch (err) {
        return res.status(500).json({ error: "Không đọc được ảnh: " + err.message });
    }
}

