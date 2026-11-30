# Bekçi için izinler (bunu sen ayarlarsın)

Bekçi, Claude Code'u sen bilgisayar başında değilken çalıştırır. O sırada izin sorusunu cevaplayacak kimse olmadığı için, izin isteyen her adım **reddedilir** (Claude Code'un resmi belgesi: https://code.claude.com/docs/en/headless.md). Stüdyonun iş yapabilmesi için aşağıdaki izinleri senin vermen gerekir. Stüdyo bu ayarları kendisi değiştirmez.

## Stüdyonun ihtiyaç duyduğu izinler
| İzin | Neden |
|---|---|
| Dosya okuma ve düzenleme (Read, Edit, Write) | Kod, belge ve ofis dosyalarını yazmak |
| `npm install`, `npm run build`, `npm test`, `npm run bot` | Paket kurmak, derlemek, test etmek |
| `npx vitest`, `npx tsc` | Testler ve tür denetimi |
| `node ofis/sunucu.mjs` | Sanal ofisi açık tutmak |
| `git add`, `git commit`, `git status`, `git diff`, `git log`, `git push` | Kayıt ve GitHub'a gönderim (zorla gönderim yok) |
| `gh repo create`, `gh api` (yalnızca Pages ayarı) | Depoyu ve yayını kurmak — bir kez |
| WebSearch, WebFetch | Mağaza kurallarını ve ad çakışmasını araştırmak (Ajan 34, 36) |
| Agent (alt ajanlar) | 38 ajanı çalıştırmak |

## Nasıl verilir (iki yol)
**Yol 1 — İzin listesi (önerilen, en güvenli):** `ofis/bekci-ayar.json` dosyasında `"ekSecenekler"` satırını şöyle yap:

```json
"ekSecenekler": ["--permission-mode", "acceptEdits", "--allowedTools", "Bash(npm *),Bash(npx vitest *),Bash(npx tsc *),Bash(node ofis/sunucu.mjs*),Bash(git add *),Bash(git commit *),Bash(git status*),Bash(git diff*),Bash(git log*),Bash(git push),Bash(git push origin main),Bash(gh repo create *),Bash(gh api *),WebSearch,WebFetch,Agent"]
```

`acceptEdits` dosya yazmayı sormadan yapar; listedeki komutlar dışında hiçbir komut çalışmaz. Kurallar virgülle ayrılır (resmi örnek: code.claude.com/docs/en/headless.md); `Bash(npm *)` gibi kuralların içindeki boşluk kuralın parçasıdır.

**Yol 2 — Otomatik kip:** `"ekSecenekler": ["--permission-mode", "auto"]`. Claude Code'un kendi denetleyicisi her adımı tek tek değerlendirir. Daha az iş takılır ama ne çalışacağını sen tek tek seçmemiş olursun.

İzinleri atlatan seçenekleri (`--dangerously-skip-permissions`, `bypassPermissions`) önermiyoruz: bu bilgisayar internete bağlı ve proje dışındaki dosyalarına da erişebilir.
