# Teknik Direktör

Telefon için (dikey ekran) çevrimdışı çalışan, tek oyunculu futbol menajerlik simülasyonu.
Gerçek isimler ve 2026/27 kadrosu oyunla gelir; Ayarlar'dan kurgusal isimlere geçilebilir. Dünyanın geri kalanı bir tohumdan üretilir.
Resmî ya da lisanslı bir ürün değildir.

- Plan ve faz görevleri: [docs/PLAN.md](docs/PLAN.md)
- Kalıcı geliştirme kuralları: [CLAUDE.md](CLAUDE.md)

## Çalıştırma

Node 22 gerekir.

```bash
npm install
```

```bash
npm run dev
```

## Doğrulama

```bash
npm run check
```

```bash
npm run balance
```

```bash
npm run e2e
```

`npm run e2e` üretim derlemesine karşı koşar; önce `npm run build` (veya `npm run check`) çalıştırılmalıdır.
İlk kullanımda tarayıcı için `npx playwright install chromium` gerekir.

## Yapı

| Klasör | İçerik |
|---|---|
| `src/engine` | Saf TypeScript simülasyon motoru. DOM, React ve tarayıcı API'si kullanmaz; deterministiktir. |
| `src/worker` | Motoru Web Worker'da çalıştıran kabuk, mesaj protokolü ve IndexedDB kalıcılığı. |
| `src/app` | React arayüzü. Motora yalnızca `bridge` üzerinden, mesajla ulaşır. |
| `tests/balance` | Arayüzsüz çok sezonlu denge ve performans testi. |
| `tests/boundary` | Katman sınırlarının zorlandığını kanıtlayan testler. |
| `tests/fixtures` | Her kayıt şeması sürümünden örnek kayıtlar. |
| `tests/e2e` | Playwright duman testleri (360×740). |
