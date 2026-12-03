const express = require('express');
const path = require('path');
const fs = require('fs');
const { execSync } = require('child_process');
const dotenv = require('dotenv');
const cors = require('cors');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5001;
const API_URL = process.env.API_URL || 'http://localhost:5000';

const distPath = path.join(__dirname, 'dist');
const distIndexPath = path.join(distPath, 'index.html');

// Tự động build React bundle nếu thư mục dist chưa tồn tại
if (!fs.existsSync(distIndexPath)) {
  console.log('🔨 [Admin Portal] Chưa có bản build React (dist/), đang chạy vite build...');
  execSync('npm run build', { cwd: __dirname, stdio: 'inherit' });
}

app.use(cors());

// Cung cấp biến môi trường trực tiếp cho Client Browser qua /env.js
app.get(['/env.js', '/portal/env.js'], (req, res) => {
  res.type('application/javascript');
  res.send(`window.__ENV__ = ${JSON.stringify({ API_URL, PORT })};`);
});

// Phục vụ ứng dụng React.js đã build (cả đường dẫn gốc và /portal)
app.use(express.static(distPath));
app.use('/portal', express.static(distPath));

// Định tuyến SPA: chuyển các request còn lại về dist/index.html
app.get('*', (req, res) => {
  res.sendFile(distIndexPath);
});

app.listen(PORT, () => {
  console.log('\n======================================================');
  console.log(`🎓 [Admin Portal - React.js] đang chạy tại: http://localhost:${PORT}`);
  console.log(`🔗 [API Backend] kết nối tới: ${API_URL}`);
  console.log('======================================================\n');
});
