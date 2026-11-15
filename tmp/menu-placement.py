from pathlib import Path
p=Path('public/app.js');s=p.read_text(encoding='utf-8')
start=s.index('<div class="account-popover"');end=s.index('</div>',start)+len('</div>');menu=s[start:end];s=s[:start]+s[end:]
needle='title="帳號選單"></button></aside>'
assert needle in s;s=s.replace(needle,needle+menu,1);p.write_text(s,encoding='utf-8')
