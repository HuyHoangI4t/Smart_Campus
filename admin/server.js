const express = require('express');
const path = require('path');
const fs = require('fs');
const { execSync } = require('child_process');
const dotenv = require('dotenv');
const cors = require('cors');

dotenv.config();

const app = express();
app.disable('x-powered-by');
const PORT = process.env.PORT || 5001;
const API_URL = process.env.API_URL || 'http://localhost:5000';

const distPath = path.join(__dirname, 'dist');
const distAssetsPath = path.join(distPath, 'assets');
const distIndexPath = path.join(distPath, 'index.html');

// Tự động build React bundle nếu thư mục dist chưa tồn tại
if (!fs.existsSync(distIndexPath)) {
  console.log('🔨 [Admin Portal] Chưa có bản build React (dist/), đang chạy vite build...');
  execSync('npm run build', { cwd: __dirname, stdio: 'inherit' });
}

// OWASP Security Headers cho Admin Portal
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use(cors());

// Cung cấp biến môi trường trực tiếp cho Client Browser qua /env.js (không cache)
app.get(['/env.js', '/portal/env.js'], (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.type('application/javascript');
  res.send(`window.__ENV__ = ${JSON.stringify({ API_URL, PORT })};`);
});

// Immutable long-term cache cho Vite hashed assets
const assetStaticOptions = { maxAge: '7d', immutable: true };
app.use('/assets', express.static(distAssetsPath, assetStaticOptions));
app.use('/portal/assets', express.static(distAssetsPath, assetStaticOptions));

// Phục vụ ứng dụng React.js đã build (HTML không cache để luôn nhận bản build mới nhất)
const distStaticOptions = {
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.html')) {
      res.setHeader('Cache-Control', 'no-cache');
    }
  }
};
app.use(express.static(distPath, distStaticOptions));
app.use('/portal', express.static(distPath, distStaticOptions));

// Định tuyến SPA: chuyển các request còn lại về dist/index.html
app.get('*', (req, res) => {
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(distIndexPath);
});

app.listen(PORT, () => {
  console.log('\n======================================================');
  console.log(`🎓 [Admin Portal - React.js] đang chạy tại: http://localhost:${PORT}`);
  console.log(`🔗 [API Backend] kết nối tới: ${API_URL}`);
  console.log('======================================================\n');
});
