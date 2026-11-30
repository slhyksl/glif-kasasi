# Kullanıcıya sorular

## S-001 · cevaplandi
**GitHub'a gönderim ve canlı yayın için GitHub aracı gerekiyor.** Bilgisayarda `gh` kurulu değil ve GitHub'a giriş yapılmadı. Giriş senin hesabınla yapılmalı; stüdyo parolanı bilemez ve giremez.
Yapman gereken: PowerShell'de `winget install --id GitHub.cli`, sonra yeni pencerede `gh auth login` (tarayıcıyla giriş).
Varsayılan: kurulana kadar her şey bilgisayarda kaydedilir (git), yayın bekler.
Etkilenen iş: I-006.
**Cevap (2026-11-30):** GitHub aracı kuruldu, kullanıcı slhyksl hesabıyla giriş yaptı. Depo herkese açık açıldı, oyun yayında: https://slhyksl.github.io/glif-kasasi/

## S-002 · cevaplandi
**Bekçi için Claude Code'un terminal komutu gerekiyor.** Claude'u masaüstü uygulamasından kullanıyorsun; `claude` komutu ise kurulu değil.
Yapman gereken: PowerShell'de `irm https://claude.ai/install.ps1 | iex`, sonra yeni pencerede `claude` yazıp bir kez giriş yap.
Varsayılan: kurulana kadar stüdyo yalnızca sen bir oturum açınca çalışır.
Etkilenen iş: bekçi.
**Cevap (2026-11-30):** Claude Code 2.1.332 kuruldu, PATH'e eklendi, kullanıcı Claude aboneliğiyle giriş yaptı.

## S-003 · bekliyor
**Bekçinin izinleri.** Sen yokken izin sorusunu cevaplayacak kimse olmadığı için izin isteyen her adım reddedilir. Hangi izinleri vereceğini `ofis/IZINLER.md` anlatıyor; ayarı sen yaparsın.
Varsayılan: izin verilmezse bekçi çalışır ama dosya yazamaz ve komut çalıştıramaz.

## S-004 · bekliyor
**Mağaza ücretleri (K5'te gerekecek).** Google Play geliştirici hesabı bir kerelik, Apple Developer Program yıllık ücret istiyor; iOS derlemesi ayrıca bir Mac gerektiriyor. Bu, "Claude dışında para yok" kuralıyla çelişiyor. Tutarları Ajan 36 resmi kaynaktan doğrulayacak.
Varsayılan: K5'e kadar web sürümü ve cihaza doğrudan kurulan Android paketi (ücretsiz). Mağazaya yükleme kararı senin.
