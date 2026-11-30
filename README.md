# HEURIX Sheet Library (`github.io` + Cloudflare Worker + Private R2)

Kho quản lý **117.803+ sheet Sky: Children of the Light** chạy hoàn toàn không cần server riêng:
- **Frontend Static (`github.io`)**: React + TypeScript + Vite + Tailwind CSS (tối ưu Mobile-first, Web Audio nghe thử, bộ lọc nhanh Tiếng Việt, 24 nhạc cụ, Tông/Hợp âm, nén `.zip` qua `fflate`).
- **Cloudflare Worker (`worker/`)**: Xác thực `User + Password` → cấp HMAC token, chống DDoS/Rate-limit và cache Edge CDN trước khi chạm vào Bucket R2 Private (bảo vệ R2 không phát sinh phí Class B).

## 1. Deploy Cloudflare Worker
```sh
cd worker
npx wrangler login
npx wrangler secret put TOKEN_SECRET       # nhập chuỗi bí mật ngẫu nhiên dài
npx wrangler secret put AUTH_USERS_JSON    # ví dụ: {"admin":"matkhau123","banbe":"sky2026"}
npx wrangler deploy
```
Sau khi deploy xong, bạn sẽ nhận được URL Worker (ví dụ `https://heurix-sheet-proxy.<subdomain>.workers.dev`).

## 2. Deploy lên GitHub Pages (`github.io`)
1. Tạo repo trên GitHub (ví dụ `heurix-sheet-library`), push thư mục này lên nhánh `main`.
2. Trong repo GitHub → **Settings → Pages → Source**: chọn **GitHub Actions**.
3. Trong **Settings → Secrets and variables → Actions → Variables**: thêm `VITE_API_BASE_URL` = URL Worker ở Bước 1 (tùy chọn; nếu bỏ trống thì người dùng có thể nhập Worker URL ngay tại màn hình đăng nhập).
4. GitHub Actions sẽ tự build và phát hành lên `https://<username>.github.io/<repo>/`.
