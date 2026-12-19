/**
 * Vercel Serverless Function: /api/analyze
 * 用途：安全保存 GEMINI_API_KEY 於 Vercel 環境變數，前端免輸入 API Key 即可使用 AI 睇圖。
 * 無需安裝任何 npm 套件（直接採用 Vercel Node.js 原生 fetch）。
 */
module.exports = async function handler(req, res) {
    // 支援瀏覽器直接打開測試後端及環境變數狀態
    if (req.method === 'GET') {
        return res.status(200).json({
            status: 'ok',
            message: 'Vercel 後端已正常運作',
            hasApiKey: Boolean(process.env.GEMINI_API_KEY)
        });
    }

    // 只允許 POST 請求進行 AI 識別
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method Not Allowed' });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
        return res.status(500).json({
            error: '伺服器尚未設定 GEMINI_API_KEY 環境變數，請到 Vercel 專案 Settings → Environment Variables 新增並重新部署。'
        });
    }

    try {
        const { parts } = req.body || {};
        if (!Array.isArray(parts) || parts.length === 0) {
            return res.status(400).json({ error: '缺少圖片或提示詞數據 (parts)' });
        }

        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`;

        const geminiResp = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{ parts }],
                generationConfig: {
                    temperature: 0.1,
                    responseMimeType: 'application/json'
                }
            })
        });

        const data = await geminiResp.json();
        if (!geminiResp.ok) {
            // 統一以 502 回傳上游 Gemini API 錯誤，避免 404 與後端路由不存在混淆
            return res.status(502).json({
                error: `Gemini API 錯誤 (${geminiResp.status})：${data.error?.message || '未知錯誤'}`
            });
        }

        return res.status(200).json(data);
    } catch (err) {
        console.error('Vercel /api/analyze 錯誤:', err);
        return res.status(500).json({ error: err.message || '伺服器內部錯誤' });
    }
};
