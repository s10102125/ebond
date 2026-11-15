from pathlib import Path
p=Path('server.js');s=p.read_text(encoding='utf-8-sig')
s=s.replace("const root =", "const { createDrive } = require('./drive');\nconst root =",1)
s=s.replace("const token =", "const googleDrive = createDrive({configPath:process.env.DRIVE_SETTINGS_FILE || path.join(__dirname,'.local','google-drive.json'),port});\nconst token =",1)
needle="    if (url.pathname.startsWith('/api/')) {"
callback='''    if (req.method === 'GET' && url.pathname === '/oauth/google/callback') {
      let ok = false;
      try { await googleDrive.callback(url.searchParams); ok = true; } catch {}
      res.writeHead(200, {'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'});
      const message = ok ? 'Google Drive 已連接，可以回到工作台備份。' : 'Google 授權未完成或已取消。請確認設定，再回工作台重新連接。';
      return res.end(`<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Google Drive 連接結果</title><link rel="stylesheet" href="/styles.css"><body><main class="oauth-result glass"><h1>${message}</h1><p>此視窗可以關閉。</p><a class="btn yellow" href="/#backup">返回一伴一伴</a></main><script>if(window.opener){for(const host of ['localhost','127.0.0.1'])window.opener.postMessage({type:'pets-drive-auth'},'http://'+host+':${port}');}</script></body></html>`);
    }
'''
assert needle in s;s=s.replace(needle,callback+needle,1)
needle="      if (url.pathname === '/api/settings'"
routes='''      if (url.pathname === '/api/drive/status' && req.method === 'GET') return json(res,200,googleDrive.status());
      if (url.pathname === '/api/drive/settings' && req.method === 'PUT') return json(res,200,googleDrive.configure(await body(req,10000)));
      if (url.pathname === '/api/drive/connect' && req.method === 'POST') { await body(req,1000); return json(res,200,googleDrive.start()); }
      if (url.pathname === '/api/drive/disconnect' && req.method === 'POST') { await body(req,1000); return json(res,200,await googleDrive.disconnect()); }
      if (url.pathname === '/api/drive/backups' && req.method === 'GET') return json(res,200,await googleDrive.list(url.searchParams.get('pageToken')||''));
      if (url.pathname === '/api/drive/backups' && req.method === 'POST') return json(res,200,await googleDrive.upload(await body(req,4*1024*1024)));
      if (url.pathname === '/api/drive/restore' && req.method === 'POST') { const input=await body(req,1000); return json(res,200,await googleDrive.restore(input.id)); }
'''
assert needle in s;s=s.replace(needle,routes+needle,1)
p.write_text(s,encoding='utf-8')
p=Path('public/index.html');s=p.read_text(encoding='utf-8');s=s.replace('<script defer src="/app.js">','<script defer src="/backup-data.js"></script><script defer src="/app.js">');p.write_text(s,encoding='utf-8')
