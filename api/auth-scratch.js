const SITE_ORIGIN = "https://scratchvbs.vercel.app/";
const CALLBACK_URL = SITE_ORIGIN + "/api/auth-scratch";
const USERNAME_PATTERN = /^[a-zA-Z0-9_-]{1,30}$/;\nconst SESSION_EPOCH = "scratchvbs-global-reset-2027-01-01";

function sendPage(res, statusCode, title, message, script) {
    res.status(statusCode);
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "no-store, max-age=0");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'");
    res.send("<!doctype html><html lang=\"en\"><head><meta charset=\"UTF-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>" + title + "</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f9f7ff;color:#49415e;font:16px/1.5 Arial,sans-serif}.card{width:min(420px,calc(100% - 40px));padding:26px;border:1px solid #e1d9f4;border-radius:14px;background:#fff;box-shadow:0 8px 30px #36205212}h1{font-size:22px;margin:0 0 10px;color:#6941a5}p{margin:0}</style></head><body><main class=\"card\"><h1>" + title + "</h1><p>" + message + "</p></main><script>" + (script || "") + "</script></body></html>");
}

export default async function handler(req, res) {
    res.setHeader("Cache-Control", "no-store, max-age=0");

    if (req.method === "GET" && req.query.action === "session-version") {\n        res.setHeader("Content-Type", "application/json; charset=utf-8");\n        res.setHeader("Access-Control-Allow-Origin", SITE_ORIGIN);\n        return res.status(200).json({ epoch: SESSION_EPOCH });\n    }\n\n    if (req.method !== "GET") {
        res.setHeader("Allow", "GET");
        return res.status(405).json({ error: "METHOD_NOT_ALLOWED" });
    }

    const privateCode = typeof req.query.privateCode === "string" ? req.query.privateCode.trim() : "";

    if (!privateCode) {
        if (req.query.error) {
            return sendPage(res, 400, "Sign-in cancelled", "Scratch account verification was cancelled. You can close this window and try again.");
        }

        const redirect = Buffer.from(CALLBACK_URL, "utf8").toString("base64");
        const authUrl = new URL("https://auth.itinerary.eu.org/auth/");
        authUrl.searchParams.set("redirect", redirect);
        authUrl.searchParams.set("name", "Scratch Explorer");
        return res.redirect(302, authUrl.toString());
    }

    if (privateCode.length > 512) {
        return sendPage(res, 400, "Sign-in failed", "The verification code was invalid. Close this window and try again.");
    }

    try {
        const verificationUrl = new URL("https://auth.itinerary.eu.org/api/auth/verifyToken");
        verificationUrl.searchParams.set("privateCode", privateCode);
        const upstream = await fetch(verificationUrl.toString(), {
            headers: { "Accept": "application/json" },
            cache: "no-store"
        });
        if (!upstream.ok) {
            return sendPage(res, 502, "Sign-in unavailable", "Scratch Auth could not verify this sign-in right now. Please try again later.");
        }

        const result = await upstream.json();
        if (result.valid !== true || result.redirect !== CALLBACK_URL || typeof result.username !== "string" || !USERNAME_PATTERN.test(result.username)) {
            return sendPage(res, 403, "Verification failed", "The Scratch identity could not be verified for Scratch Explorer. Close this window and retry sign-in.");
        }

        const username = JSON.stringify(result.username);
        const origin = JSON.stringify(SITE_ORIGIN);
        const script = "if(window.opener&&!window.opener.closed){window.opener.postMessage({type:'scratch-explorer-auth',username:" + username + "}," + origin + ");document.querySelector('p').textContent='Sign-in complete. This window will close automatically.';setTimeout(function(){window.close()},500)}else{document.querySelector('p').textContent='Sign-in was verified. Return to Scratch Explorer to continue.'}";
        return sendPage(res, 200, "Sign-in complete", "Your Scratch identity has been verified.", script);
    } catch (error) {
        return sendPage(res, 502, "Sign-in unavailable", "A network error prevented verification. Please try again later.");
    }
}
