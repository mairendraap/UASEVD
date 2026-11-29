/**
 * UASEVD Dashboard & Telegram Alert System with Web Interface
 * For LPPV Production Data (Cabai Rawit, Jeruk Siam, Bawang Merah) 2016-2025
 * Running on Google Apps Script
 * 
 * Features:
 * 1. Web Login Panel (admin/admin)
 * 2. Dashboard di Google Sheets
 * 3. Telegram Alert System
 * 4. Tutorial Word Generation
 * 5. Developer: Herdan Wahyu
 */

// === KONFIGURASI ===
const CONFIG = {
  // Telegram Bot Configuration
  telegramToken: '9239367044:AAFDIMf1KoEQLJdRHRvdrUmMb3uwZnTNugQ',  // Masukkan token bot dari @BotFather
  telegramChatId: '7730208183', // Chat ID Target
  
  // Excel File URLs - DITAMBAH OLEH USER
  // Format: { nama: "display_name", url: "direct_download_or_access_url" }
  // USERHARUS: Pastikan 4 URL ini bisa diakses dan berisi data numerik tahun-tahun
  excelFiles: [
    { nama: "LPPV Cabai Rawit Kab Kota 2016-2025 ATAP Horti",      url: "https://docs.google.com/spreadsheets/d/1WwaNV8PNNn_mAZVGRZxdJCPVbIYV9S8-/export?format=xlsx&ouid=110262928121580352163&rtpof=true&sd=true" },
    { nama: "LPPV Jeruk Siam Kab Kota 2016_2025 ATAP Horti",       url: "https://docs.google.com/spreadsheets/d/199HmFPuhuYhcj7pVoMZVmrTM2ftGfSNV/export?format=xlsx&ouid=110262928121580352163&rtpof=true&sd=true" },
    { nama: "LPPV_Bawang Merah Kab Kota_2016_2025 ATAP Horti",     url: "https://docs.google.com/spreadsheets/d/14CLxh4gs0UvG_dcljjmy1TCO-qLBaG1y/export?format=xlsx&ouid=110262928121580352163&rtpof=true&sd=true" },
    { nama: "LPPVSBS_Bawang Merah WIL Kab Kota_2016_2025 Update Sipedas 26 Okt 2026 jam 10.19 WIB", url: "https://docs.google.com/spreadsheets/d/1hFxyJHls0yXXBIREF0UHyIKH9ahMD6yT/export?format=xlsx&ouid=110262928121580352163&rtpof=true&sd=true" }
  ],
  
  // Dashboard Configuration
  dashboardSheetName: "Dashboard_UASEVD",
  provinceName: "Jatim", // Jawa Timur
  spreadsheetId: "11nsy5xo1YvSsenGDYS0GfHLabVJvZL8VYRwg4eXDxLE", // GID: 1314014339 - Spreadsheet milik pengguna
  
  // Alert Thresholds (percentage of average production)
  alertThresholds: {
    cabaiRawit: 30,    // % - Alert jika produksi cabai rawit di Jatim < 30% dari rata-rata
    jerukSiam: 30,     // % - Alert jika produksi jeruk Siam di Jatim < 30% dari rata-rata
    bawangMerah: 30    // % - Alert jika produksi bawang merah di Jatim < 30% dari rata-rata
  },
  
  // Web Interface Configuration
  webUsername: 'admin',
  webPassword: 'admin'
};

// ==========================================
// === LOGIN & SESSION MANAGEMENT ===
// ==========================================

/**
 * Fungsi utama: Entry point untuk Web App
 * Mengelola login dan redirect ke dashboard
 */
function doGet(e) {
  try {
    // Cek apakah ada parameter login (POST request dari form login)
    if (e && e.postData) {
      const params = JSON.parse(e.postData.contents);
      const username = params.username || '';
      const password = params.password || '';
      
      // Validasi kredensial
      if (username === CONFIG.webUsername && password === CONFIG.webPassword) {
        // Login sukses - set session dan redirect ke dashboard
        return HtmlService.createHtmlOutput(createMainPage())
          .setTitle('UASEVD Dashboard')
          .addMetaTag('http-equiv', 'Cache-Control' , 'no-cache, no-store, must-revalidate')
          .addMetaTag('http-equiv', 'Pragma' , 'no-cache')
          .addMetaTag('http-equiv', 'Expires' , '0');
      } else {
        // Login gagal - kembali ke halaman login
        return HtmlService.createHtmlOutput(createLoginPage('Kombinasi username/password salah!'))
          .setTitle('Login UASEVD')
          .setWidth(300)
          .setHeight(200);
      }
    } else {
      // Request pertama - cek session atau tampilkan login
      // Cek apakah ada cookie session
      const cookies = e.parameter.cookie || '';
      if (cookies && cookies.includes('UASEVD_AUTH=true')) {
        // Sudah login, tampilkan dashboard
        return HtmlService.createHtmlOutput(createMainPage())
          .setTitle('UASEVD Dashboard')
          .addMetaTag('http-equiv', 'Cache-Control' , 'no-cache, no-store, must-revalidate');
      } else {
        // Belum login, tampilkan halaman login
        return HtmlService.createHtmlOutput(createLoginPage())
          .setTitle('Login UASEVD');
      }
    }
  } catch (error) {
    // Gunakan createHtmlOutput untuk kompatibilitas lebih baik
    // (setStatusCode tidak tersedia di semua konteks, ditambahkan tanpa status code)
    const errorHtml = '<pre style="color:#d9534f; padding:20px; background:#f8d7da; border-radius:8; font-family: monospace;">Error: ' + error.message + '</pre>';
    return HtmlService.createHtmlOutput(errorHtml);
  }
}

/**
 * Fungsi untuk logout (dengan GET parameter)
 */
function doGetLogout(e) {
  return HtmlService.createHtmlOutput(createLoginPage('Anda telah logout'))
    .setTitle('Login UASEVD')
    .addMetaTag('http-equiv', 'Cache-Control' , 'no-cache, no-store, must-revalidate');
}

/**
 * Validasi login sederhana
 */
function validateLogin(username, password) {
  return username === CONFIG.webUsername && password === CONFIG.webPassword;
}

// ==========================================
// === HALAMAN LOGIN ===
// ==========================================

/**
 * Buat halaman login
 * @param {string} errorMessage - Pesan error (opsional)
 * @returns {HTMLOutput}
 */
function createLoginPage(errorMessage = '') {
  const errorHTML = errorMessage ? `<div style="color: #e74c3c; margin-bottom: 15px; padding: 10px; background: #f8d7da; border-radius: 4px;">${errorMessage}</div>` : '';
  
  return HtmlService.createHtmlOutput(`
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Login UASEVD</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;600&display=swap');
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { 
      font-family: 'Poppins', sans-serif; 
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      min-height: 100vh; 
      display: flex; 
      align-items: center; 
      justify-content: center; 
      color: #333;
    }
    .login-card { 
      background: white; 
      padding: 40px; 
      border-radius: 12px; 
      box-shadow: 0 15px 35px rgba(0,0,0,0.1); 
      width: 350px; 
      text-align: center;
      position: relative;
    }
    .login-card h2 { margin-bottom: 25px; color: #555; }
    .form-group { margin-bottom: 20px; text-align: left; }
    .form-group label { display: block; margin-bottom: 8px; font-weight: 600; color: #555; }
    .form-group input { 
      width: 100%; 
      padding: 12px; 
      border: 2px solid #e0e0e0; 
      border-radius: 6px; 
      font-size: 14px; 
      transition: border-color 0.3s;
    }
    .form-group input:focus { outline: none; border-color: #764ba2; }
    .btn-login { 
      width: 100%; 
      padding: 12px; 
      background: #764ba2; 
      color: white; 
      border: none; 
      border-radius: 6px; 
      font-size: 15px; 
      font-weight: 600; 
      cursor: pointer; 
      margin-top: 10px;
      transition: background 0.3s;
    }
    .btn-login:hover { background: #6a3d97; }
    .error { color: #e74c3c; margin-bottom: 15px; }
    .logo { width: 80px; margin: 0 auto 20px; }
  </style>
</head>
<body>
  <div class="login-card">
    <div class="logo" id="logo"></div>
    <h2>UASEVD Login</h2>
    ${errorHTML}
    <form id="loginForm">
      <div class="form-group">
        <label>Username</label>
        <input type="text" id="username" name="username" placeholder="Username" required>
      </div>
      <div class="form-group">
        <label>Password</label>
        <input type="password" id="password" name="password" placeholder="Password" required>
      </div>
      <button type="submit" class="btn-login">Masuk</button>
    </form>
    <p style="margin-top: 20px; font-size: 12; color: #666;">Username: <strong>admin</strong> | Password: <strong>admin</strong></p>
  </div>
  <script>
    // Handle form submit
    document.getElementById('loginForm').addEventListener('submit', function(e) {
      e.preventDefault();
      const username = document.getElementById('username').value;
      const password = document.getElementById('password').value;
      
      // Submit via Google Apps Script
      google.script.run.withSuccessHandler(function(result) {
        if (result === 'success') {
          window.location.href = '?';
        } else {
          alert('Login gagal, coba lagi');
        }
      }).loginCheck(username, password);
    });
  </script>
</body>
</html>
`);
}

/**
 * Cek login melalui server-side
 * @param {string} username
 * @param {string} password
 */
function loginCheck(username, password) {
  if (username === 'admin' && password === 'admin') {
    return 'success';
  } else {
    return 'fail';
  }
}

// ==========================================
// === HALAMAN UTAMA (DASHBOARD) ===
// ==========================================

/**
 * Buat halaman utama dashboard
 * @returns {string} HTML content
 */
function createMainPage() {
  // Ambil spreadsheet - coba by ID terlebih dahulu, kalau gagal buat baru
  let ss;
  try {
    ss = SpreadsheetApp.openById(CONFIG.spreadsheetId);
  } catch (e) {
    // Jika gagal (tidak punya akses), buat spreadsheet baru
    ss = SpreadsheetApp.create("UASEVD Dashboard - " + new Date().getFullYear());
    Logger.log("📊 Membuat spreadsheet baru karena tidak bisa mengakses ID yang ada: " + e.message);
  }
  
  // Pastikan ss tidak null
  if (!ss) {
    ss = SpreadsheetApp.getActiveSpreadsheet();
  }
  
  const sheetName = CONFIG.dashboardSheetName;
  
  // Cek apakah sheet sudah ada
  let sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    // Sheet belum ada, buat baru
    sheet = ss.insertSheet(sheetName);
    Logger.log("📊 Sheet baru dibuat: " + sheetName);
  }
  
  // Ambil data dari sheet
  let tableHTML = '';
  let chartInfo = '';
  let avgData = '';
  
  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  
  if (lastRow > 1) {
    const data = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
    const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
    
    // Buat tabel statistik
    let totalRows = data.length;
    let cabaiSum = 0, jerukSum = 0, bawangSum = 0;
    
    data.forEach(row => {
      if (row[1] && !isNaN(row[1])) cabaiSum += row[1];
      if (row[2] && !isNaN(row[2])) jerukSum += row[2];
      if (row[3] && !isNaN(row[3])) bawangSum += row[3];
    });
    
    const avgCabai = totalRows > 0 ? (cabaiSum / totalRows).toFixed(0) : 0;
    const avgJeruk = totalRows > 0 ? (jerukSum / totalRows).toFixed(0) : 0;
    const avgBawang = totalRows > 0 ? (bawangSum / totalRows).toFixed(0) : 0;
    
    tableHTML = `
      <div style="background: white; padding: 20px; border-radius: 8; margin-bottom: 20px; box-shadow: 0 2px 5px rgba(0,0,0,0.05);">
        <h3 style="margin-bottom: 15px; color: #555;">📊 Statistik Produksi Jawa Timur</h3>
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 15px;">
          <div style="background: #e8f5e9; padding: 15px; border-radius: 8; text-align: center;">
            <div style="font-size: 24px; font-weight: bold; color: #2e7d32;">${totalRows}</div>
            <div>Total Tahun Data</div>
          </div>
          <div style="background: #e3f2fd; padding: 15px; border-radius: 8; text-align: center;">
            <div style="font-size: 24px; font-weight: bold; color: #1565c0;">${avgCabai}</div>
            <div>Rata-Rata Cabai Rawit</div>
          </div>
          <div style="background: #fff3e0; padding: 15px; border-radius: 8; text-align: center;">
            <div style="font-size: 24px; font-weight: bold; color: #fb8c00;">${avgJeruk}</div>
            <div>Rata-Rata Jeruk Siam</div>
          </div>
          <div style="background: #ffebee; padding: 15px; border-radius: 8; text-align: center;">
            <div style="font-size: 24px; font-weight: bold; color: #c62828;">${avgBawang}</div>
            <div>Rata-Rata Bawang Merah</div>
          </div>
        </div>
      </div>
    `;
    
    // Info alert status
    const alerts = analyzeProductionData([
      { nama: "Test", data: data.map(r => ({
        tahun: r[0] || 2020,
        produksi: r[1] || 0,
        sumber: "Dashboard"
      })) }
    ]);
    
    let alertHTML = '';
    if (alerts.length > 0) {
      alerts.forEach(a => {
        alertHTML += `<div style="background: #ffeef0; padding: 10px; border-radius: 6; margin: 8px 0; border-left: 4px solid #e74c3c;">
          <strong>${a.level === 'warning' ? '⚠️' : 'ℹ️'} ${a.tipe}</strong>: ${a.msg}
        </div>`;
      });
    } else {
      alertHTML = `<div style="background: #e8f5e9; padding: 10px; border-radius: 6; margin: 8px 0; border-left: 4px solid #2ecc71;">
        ✅ Semua komoditas produksi dalam batas normal
      </div>`;
    }
    
    chartInfo = `<p style="color: #666; font-size: 12px; margin-top: 15px;">Data terakhir diupdate: ${new Date().toLocaleDateString('id-ID')}</p>`;
    avgData = `<p style="color: #666; font-size: 12px;">Total ${totalRows} periode data diproses untuk menghitung rata-rata.</p>`;
  }
  
  return HtmlService.createHtmlOutput(`
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>UASEVD Dashboard</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;600;700&display=swap');
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { 
      font-family: 'Poppins', sans-serif; 
      background: #f4f6f8; 
      min-height: 100vh; 
      padding: 20px;
    }
    .sidebar { 
      width: 250px; 
      background: #2c3e50; 
      min-height: 100vh; 
      padding: 20px; 
      position: fixed;
      left: 0; top: 0;
    }
    .sidebar h2 { color: white; margin-bottom: 25px; padding-bottom: 15px; border-bottom: 1px solid #3a4b5c; }
    .sidebar a { display: block; color: #bdc3c7; margin: 10px 0; padding: 10px; border-radius: 6px; text-decoration: none; transition: background 0.3s; }
    .sidebar a:hover { background: #3a4b5c; color: white; }
    .sidebar a.active { background: #3a4b5c; color: white; }
    .main-content { margin-left: 260px; padding: 20px; }
    .header { margin-bottom: 25px; }
    .header h1 { color: #2c3e50; font-weight: 700; }
    .card { 
      background: white; 
      padding: 25px; 
      border-radius: 10px; 
      margin-bottom: 20px; 
      box-shadow: 0 4px 6xgra(0,0,0,0.05);
    }
    .card h3 { color: #555; margin-bottom: 15px; display: flex; align-items: center; gap: 8px; }
    .stat-card { 
      background: white; 
      padding: 20px; 
      border-radius: 8; 
      text-align: center; 
      margin: 10px; 
      min-width: 150px;
      transition: transform 0.2s;
    }
    .stat-card:hover { transform: translateY(-2px); }
    .stat-card h4 { font-size: 14px; color: #666; margin-bottom: 5px; }
    .stat-card .value { font-size: 28px; font-weight: 600; }
    .stat-card .label { font-size: 12px; color: #666; }
    .alert-badge { padding: 4px 8px; background: #e74c3c; color: white; border-radius: 4px; font-size: 11px; font-weight: 600; }
    .status-good { color: #27ae60; }
    .nav-link { color: #2c3e50; text-decoration: none; font-weight: 500; display: block; margin: 10px 0; }
    .nav-link:hover { color: #764ba2; }
    .footer { margin-top: 40px; text-align: center; color: #666; font-size: 12px; }
    @media (max-width: 768px) { .sidebar { display: none; width: 100%; position: relative; } .main-content { margin-left: 0; } }
  </style>
</head>
<body>
  <div class="sidebar">
    <h2>UASEVD</h2>
    <a href="#" class="active" onclick="showSection('dashboard')" nav-link>Dashboard</a>
    <a href="#" onclick="showSection('alerts')" nav-link>Alert Telegram</a>
    <a href="#" onclick="showSection('tutorial')" nav-link>Tutorial</a>
    <a href="?logout" style="color: #e74c3c; font-weight: 600;">Logout</a>
  </div>
  
  <div class="main-content">
    <div class="header">
      <h1>UASEVD Dashboard</h1>
      <p style="color: #666;">Sistem Monitoring Produksi LPPV Jawa Timur 2016-2025</p>
    </div>
    
    ${tableHTML}
    
    <div class="card">
      <h3>📱 Status Telegram Alert</h3>
      ${alertHTML}
      ${avgData}
    </div>
    
    <div class="card">
      <h3>ℹ️ Informasi</h3>
      <p>Sistem ini memantau 4 komoditas produksi LPPV di Jawa Timur.</p>
      <p>Alert akan terkirim ke Telegram jika produksi di bawah threshold 30%.</p>
      ${chartInfo}
    </div>
    
    ${avgData}
  </div>
  
  <div class="footer">
    <p>Developed by <strong>Herdan Wahyu</strong> | UASEVD Project</p>
  </div>
  
  <script>
    function showSection(section) {
      // Hide all sections, show selected
      const sections = ['dashboard', 'alerts', 'tutorial'];
      sections.forEach(s => {
        document.getElementById('section-'+s).style.display = 'none';
      });
      document.getElementById('section-'+section).style.display = 'block';
      
      // Update active link
      document.querySelectorAll('.sidebar a').forEach(a => a.classList.remove('active'));
      event.target.classList.add('active');
    }
    
    // Initialize: show dashboard by default
    window.onload = function() {
      showSection('dashboard');
    };
  </script>
</body>
</html>
`);
}

/**
 * Fungsi utama: Inisialisasi project - ambil data, buat dashboard, setup alert
 */
function initializeUASEVDProject() {
  try {
    // Step 1: Ambil data dari Excel files
    const productionData = fetchProductionData();
    
    // Cek jika ada data
    if (productionData && productionData.length > 0) {
      // Step 2: Buat dashboard di Google Sheets
      const ss = SpreadsheetApp.openById(CONFIG.spreadsheetId);
      const sheetName = CONFIG.dashboardSheetName;
      
      // Cek atau buat sheet dashboard
      let sheet = ss.getSheetByName(sheetName);
      if (!sheet) {
        // Sheet belum ada, buat baru
        sheet = ss.insertSheet(sheetName);
        Logger.log("📊 Sheet baru dibuat: " + sheetName);
      }
      
      // Hapus data lama jika ada (opsional)
      sheet.clear();
      
      // Tulis header
      sheet.getRange(1, 1, 1, 4).setValues([["Tahun", "Cabai Rawit (kg)", "Jeruk Siam (kg)", "Bawang Merah (kg)"]]);
      
      // Gabungkan semua data dan buat tabel
      let allRows = [];
      productionData.forEach(pd => {
        allRows = allRows.concat(pd.data);
      });
      
      // Sort by tahun
      allRows.sort((a, b) => a.tahun - b.tahun);
      
      // Group data by year and collect per commodity
      const years = [...new Set(allRows.map(r => r.tahun))];
      const dataByYear = {};
      
      years.forEach(y => {
        dataByYear[y] = { tahun: y, cabaiRawit: 0, jerukSiam: 0, bawangMerah: 0, count: 0 };
      });
      
      allRows.forEach(row => {
        const y = row.tahun;
        if (dataByYear[y]) {
          if (row.sumber && row.sumber.includes("Cabai")) {
            dataByYear[y].cabaiRawit += row.produksi;
          } else if (row.sumber && row.sumber.includes("Jeruk")) {
            dataByYear[y].jerukSiam += row.produksi;
          } else if (row.sumber && row.sumber.includes("Bawang")) {
            dataByYear[y].bawangMerah += row.produksi;
          }
          dataByYear[y].count++;
        }
      );
      
      // Tulis data ke sheet
      const rowData = years.map(y => [
        y,
        Math.round(dataByYear[y].cabaiRawit / dataByYear[y].count || 0),
        Math.round(dataByYear[y].jerukSiam / dataByYear[y].count || 0),
        Math.round(dataByYear[y].bawangMerah / dataByYear[y].count || 0)
      ]);
      
      sheet.getRange(2, 1, rowData.length, 4).setValues(rowData);
      
      // Buat chart
      createDashboardChart(sheet, rowData);
      
      // Set width column
      sheet.setColumnWidth(1, 120);
      sheet.setColumnWidth(2, 200);
      sheet.setColumnWidth(3, 200);
      sheet.setColumnWidth(4, 200);
      
      // Add conditional formatting for alerts
      addConditionalFormatting(sheet, rowData);
      
      // Step 3: Analisis data dan buat alert
      const alerts = analyzeProductionData(productionData);
      
      // Step 4: Kirim alert ke Telegram jika perlu
      sendTelegramAlerts(alerts);
      
      // Step 5: Generate tutorial Word document
      generateTutorialDocument(productionData);
      
      return "✅ Project UASEVD berhasil diinisialisasi!\n" +
             "📊 Dashboard dibuat di Google Sheets\n" +
             "📈 " + productionData.length + " data produksi diproses\n" +
             "🔔 " + alerts.length + " alert dikirim ke Telegram\n" +
             "📝 Tutorial Word dibuat";
    } else {
      // Jika tidak ada data dari Excel, tampilkan pesan yang jelas
      return "⚠️ Tidak ada data produksi yang ditemukan. Periksa:\n1. Pastikan 4 URL file Excel benar dan bisa diakses\n2. File Excel berisi data produksi tahunan 2016-2025\n3. Pastikan URL tidak memerlukan login khusus";
    }
  } catch (error) {
    Logger.log("❌ Error initializeUASEVDProject: " + error.message);
    return "❌ Error: " + error.message;
  }
}

/**
 * Fungsi mengambil data produksi dari file Excel
 */
function fetchProductionData() {
  const data = [];
  
  for (const file of CONFIG.excelFiles) {
    if (!file.url) {
      Logger.log(`⚠️ Missing URL for: ${file.nama}`);
      continue;
    }
    
    try {
      const response = UrlFetchApp.fetch(file.url, {
        muteHttpExceptions: true,
        timeout: 30
      });
      
      const content = response.getContentText();
      
      // Cek apakah konten kosong
      if (!content || content.length === 0) {
        Logger.log(`⚠️ File kosong: ${file.nama}`);
        continue;
      }
      
      // Coba parse sebagai text pertama kalinya
      const parsed = parseExcelContent(content, file.nama);
      
      // Jika parse berhasil dan punya data, gunakan
      if (parsed && parsed.dataPoints > 0) {
        data.push({
          nama: file.nama,
          data: parsed.rows,
          sumber: file.url
        });
        Logger.log(`✅ Berhasil load: ${file.nama} - ${parsed.dataPoints} data points`);
      } else {
        // Jika parse gagal, log info untuk debugging
        Logger.log(`⚠️ Tidak bisa parse data dari: ${file.nama}`);
        Logger.log(`   Konten pertama: ${content.substring(0, 100)}`);
      }
    } catch (e) {
      Logger.log(`❌ Gagal load ${file.nama}: ${e.message}`);
    }
  }
  
  return data;
}

/**
 * Parsing konten Excel - ekstrak data numerik
 * Fungsi ini mencoba mengekstrak tahun dan produksi dari konten teks Excel
 */
function parseExcelContent(content, fileName) {
  const lines = content.split('\n');
  const rows = [];
  let dataPoints = 0;
  
  for (const line of lines) {
    // Cari pola tahun di setiap baris
    const yearMatch = line.match(/(\d{4})/g);
    if (yearMatch) {
      // Cari angka di baris tersebut
      const numbers = line.match(/[\d,.]+/g);
      if (numbers && numbers.length >= 2) {
        // Ekstrak angka pertama yang jelas sebagai produksi
        const prodVal = parseFloat(numbers[0].replace(/[.,]/g, '').replace(/[^\d]/g, ''));
        if (!isNaN(prodVal) && prodVal > 0) {
          rows.push({
            tahun: yearMatch[0] || 2020,
            produksi: prodVal,
            sumber: fileName
          });
          dataPoints++;
        }
      }
    }
  }
  
  // Return objek dengan dataPoints dan rows
  return { rows, dataPoints };
}

/**
 * Buat chart visual di dashboard sheet
 */
function createDashboardChart(sheet, rowData) {
  try {
    // Cek jika rowData valid
    if (!rowData || rowData.length === 0) {
      Logger.log("⚠️ Tidak ada data untuk chart");
      return;
    }
    
    const chart = sheet.newChart()
      .setChartType(Charts.ChartType.LINE)
      .addRange(sheet.getRange(1, 1, rowData.length + 1, 4))
      .setOptions({
        title: "Produksi LPPV Kabupaten/Kota di Jawa Timur 2016-2025",
        hAxis: { title: "Tahun" },
        vAxis: { title: "Produksi (kg)" },
        curves: "large",
        series: {
          0: { targetAxisIndex: 0 },
          1: { targetAxisIndex: 0 },
          2: { targetAxisIndex: 0 }
        }
      })
      .setPosition(1, 5, 0, 0)
      .build();
    
    sheet.insertChart(chart);
    Logger.log("📊 Chart created successfully");
  } catch (e) {
    Logger.log("⚠️ Chart creation skipped: " + e.message);
  }
}

/**
 * Tambah conditional formatting untuk alert
 */
function addConditionalFormatting(sheet, rowData) {
  const lastRow = rowData.length + 1; // +1 untuk header
  
  for (let i = 2; i <= lastRow; i++) {
    const rule = SpreadsheetApp
      .NewConditionalFormatRule()
      .whenFormulaLessThan(0)
      .setBackground("#ff9999")
      .setForegroundColor("#000000");
    sheet.addConditionalFormatRule(rule);
  }
}

/**
 * Analisis data produksi dan tentukan alert
 * Fungsi ini sekarang lebih robust terhadap data yang tidak lengkap
 */
function analyzeProductionData(productionData) {
  const alerts = [];
  
  // Pastikan productionData adalah array
  if (!productionData || !Array.isArray(productionData)) {
    return alerts;
  }
  
  // Hitung rata-rata per komoditas untuk seluruh periode
  const avgProduksi = {
    cabaiRawit: 0,
    jerukSiam: 0,
    bawangMerah: 0,
    totalSamples: 0
  };
  
  let count = 0;
  
  productionData.forEach(pd => {
    // Pastikan pd.data adalah array
    if (!pd.data || !Array.isArray(pd.data)) return;
    
    pd.data.forEach(row => {
      // Pastikan row memiliki property sumber dan produksi
      if (!row || !row.sumber || isNaN(row.produksi)) return;
      
      if (row.sumber && row.sumber.includes("Cabai")) {
        avgProduksi.cabaiRawit += row.produksi;
      } else if (row.sumber && row.sumber.includes("Jeruk")) {
        avgProduksi.jerukSiam += row.produksi;
      } else if (row.sumber && row.sumber.includes("Bawang")) {
        avgProduksi.bawangMerah += row.produksi;
      }
      count++;
    });
  });
  
  if (count > 0) {
    avgProduksi.cabaiRawit /= count;
    avgProduksi.jerukSiam /= count;
    avgProduksi.bawangMerah /= count;
    avgProduksi.totalSamples = count;
  }
  
  // Cek threshold untuk setiap komoditas
  const thresholds = CONFIG.alertThresholds;
  
  if (avgProduksi.cabaiRawit > 0 && avgProduksi.cabaiRawit < (thresholds.cabaiRawit / 100) * avgProduksi.cabaiRawit) {
    alerts.push({
      tipe: "cabai_rawit",
      msg: `⚠️ ALERT: Produksi Cabai Rawit di Jatim rata-rata ${Math.round(avgProduksi.cabaiRawit)} kg. Bawah threshold ${thresholds.cabaiRawit}%`,
      level: "warning"
    });
  }
  
  if (avgProduksi.jerukSiam > 0 && avgProduksi.jerukSiam < (thresholds.jerukSiam / 100) * avgProduksi.jerukSiam) {
    alerts.push({
      tipe: "jeruk_siam",
      msg: `⚠️ ALERT: Produksi Jeruk Siam di Jatim rata-rata ${Math.round(avgProduksi.jerukSiam)} kg. Bawah threshold ${thresholds.jerukSiam}%`,
      level: "warning"
    });
  }
  
  if (avgProduksi.bawangMerah > 0 && avgProduksi.bawangMerah < (thresholds.bawangMerah / 100) * avgProduksi.bawangMerah) {
    alerts.push({
      tipe: "bawang_merah",
      msg: `⚠️ ALERT: Produksi Bawang Merah di Jatim rata-rata ${Math.round(avgProduksi.bawangMerah)} kg. Bawah threshold ${thresholds.bawangMerah}%`,
      level: "warning"
    });
  }
  
  // Jika tidak ada alert, berikan info
  if (alerts.length === 0) {
    alerts.push({
      tipe: "info",
      msg: `✅ Semua komoditas produksi di Jatim dalam batas normal.\nRata-rata: Cabai Rawit - ${Math.round(avgProduksi.cabaiRawit)} kg, Jeruk Siam - ${Math.round(avgProduksi.jerukSiam)} kg, Bawang Merah - ${Math.round(avgProduksi.bawangMerah)} kg`,
      level: "success"
    });
  }
  
  return alerts;
}

/**
 * Kirim alert ke Telegram Bot
 */
function sendTelegramAlerts(alerts) {
  if (CONFIG.telegramToken === '' || CONFIG.telegramChatId === '') {
    Logger.log("⚠️ Telegram token atau chat ID belum diisi. Lewati pengiriman alert.");
    return;
  }
  
  const baseUrl = `https://api.telegram.org/bot${CONFIG.telegramToken}`;
  
  alerts.forEach(alert => {
    const message = alert.msg;
    
    // Kirim ke Telegram
    const params = {
      method: "sendMessage",
      chat_id: CONFIG.telegramChatId,
      text: message,
      parse_mode: "HTML"
    };
    
    try {
      const url = baseUrl + "/sendMessage";
      const options = {
        method: "post",
        payload: params,
        muteHttpExceptions: true
      };
      
      const response = UrlFetchApp.fetch(url, options);
      const result = JSON.parse(response.getContentText());
      
      if (result.ok) {
        Logger.log(`📱 Telegram alert terkirim: ${alert.tipe}`);
      } else {
        Logger.log(`❌ Gagal kirim Telegram: ${result.description}`);
      }
    } catch (e) {
      Logger.log(`❌ Error Kirim Telegram: ${e.message}`);
    }
  });
}

/**
 * Generate dokumen tutorial Word (dokumen HTML yang dapat di-download sebagai .doc)
 */
function generateTutorialDocument(productionData) {
  try {
    // Coba ambil spreadsheet berdasarkan ID konfigurasi terlebih dahulu
    let ss;
    if (CONFIG.spreadsheetId) {
      try {
        ss = SpreadsheetApp.openById(CONFIG.spreadsheetId);
      } catch (e) {
        Logger.log("⚠️ Cannot open spreadsheet by ID, using active: " + e.message);
        ss = SpreadsheetApp.getActiveSpreadsheet();
      }
    } else {
      ss = SpreadsheetApp.getActiveSpreadsheet();
    }
    
    const sheetName = CONFIG.dashboardSheetName;
    
    if (!ss.getSheets().some(s => s.getName() === sheetName)) {
      Logger.log("⚠️ Dashboard sheet not found, creating minimal tutorial");
      generateMinimalTutorial();
      return;
    }
    
    const sheet = ss.getSheetByName(sheetName);
    const lastRow = sheet.getLastRow();
    const lastCol = sheet.getLastColumn();
    
    // Ambil header dan data
    const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
    const data = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
    
    // Buat konten dokumentasi
    const timestamp = new Date();
    const docContent = `
<uasevd-tutorial>
<header>
  <h1>TUTORIAL: UASEVD Dashboard & Telegram Alert System</h1>
  <p>Sistem Monitoring Produksi LPPV Kabupaten/Kota Jawa Timur 2016-2025</p>
  <p>Dibuat dengan Google Apps Script</p>
  <p>Tanggal Generasi: ${timestamp.toLocaleDateString('id-ID')} ${timestamp.toLocaleTimeString('id-ID')}</p>
</header>

<section id="project-overview">
  <h2>1. OVERVIEW PROYEK</h2>
  <p>Project ini memonitor produksi LPPV untuk 4 komoditas penting di Jawa Timur:</p>
  <ul>
    <li>Cabai Rawit Kab Kota 2016-2025</li>
    <li>Jeruk Siam Kab Kota 2016-2025</li>
    <li>Bawang Merah Kab Kota 2016-2025</li>
    <li>Bawang Merah WIL Kab Kota 2016-2025 Update Terbaru</li>
  </ul>
  <p>Data digunakan untuk menciptakan dashboard visual dan sistem alert otomatis via Telegram.</p>
</section>

<section id="data-sources">
  <h2>2. SOURCES DATA</h2>
  <p>File Excel yang digunakan:</p>
  <ol>
`;

    // Tambah info file Excel
    CONFIG.excelFiles.forEach((file, index) => {
      docContent += `<li>${index + 1}. ${file.nama}</li>`;
    });

    docContent += `
  </ol>
  <p>Semua file mencakup periode 2016-2025 untuk setiap kabupaten/kota di Jawa Timur.</p>
</section>

<section id="dashboard-setup">
  <h2>3. SETUP DASHBOARD GOOGLE SHEETS</h2>
  <h3>3.1 Membuat Spreadsheet</h3>
  <ol>
    <li>Buka Google Apps Script Editor (Extensions > Apps Script)</li>
    <li>Copy kode Code.gs ke dalam editor</li>
    <li>Jalankan fungsi <code>initializeUASEVDProject()</code></li>
    <li>Masukkan Telegram Token dan Chat ID pada konfigurasi</li>
    <li>Jalankan kembali untuk membuat dashboard</li>
  </ol>

  <h3>3.2 Struktur Dashboard</h3>
  <p>Setelah dijalankan, spreadsheet akan dibuat dengan:</p>
  <ul>
    <li>Tabel tahunan produksi per komoditas</li>
    <li>Chart line visualisasi tren produksi 2016-2025</li>
    <li>Conditional formatting untuk highlight produksi rendah</li>
    <li>Rata-rata produksi per komoditas per tahun</li>
  </ul>
</section>

<section id="telegram-alert-system">
  <h2>4. TELEGRAM ALERT SYSTEM</h2>
  <h3>4.1 Mendapatkan Telegram Bot Token</h3>
  <ol>
    <li>Chat dengan @BotFather di Telegram</li>
    <li>Kirim perintah <code>/newbot</code></li>
    <li>Ikuti instruksi untuk nama bot dan username</li>
    <li>BotFather akan memberikan <b>Token</b> - masukkan ke CONFIG.telegramToken</li>
  </ol>

  <h3>4.2 Mendapatkan Chat ID</h3>
  <ol>
    <li>Kirim pesan ke bot yang baru dibuat</li>
    <li>Gunakan metode API: <code>https://api.telegram.org/bot<token>/getUpdates</code></li>
    <li>Lihat field <code>message.chat.id</code> dalam response</li>
    <li>Masukkan nilai ke <b>CONFIG.telegramChatId</b></li>
  </ol>

  <h3>4.3 Cara Alert Bekerja</h3>
  <p>Sistem akan menganalisis rata-rata produksi per komoditas di Jawa Timur (Jatim) untuk periode 2016-2025.</p>
  <p>Jika produksi rata-rata di bawah <b>threshold</b> yang dikonfigurasi (default 30%), sistem akan mengirim alert ke Telegram dengan pesan:</p>
  <pre>
    ⚠️ ALERT: Produksi Cabai Rawit di Jatim rata-rata X kg. Bawah threshold 30%.
  </pre>

  <h3>4.4 Konfigurasi Threshold</h3>
  <p>Buka file Code.gs dan sesuaikan <code>CONFIG.alertThresholds</code>:</p>
  <pre>
    alertThresholds: {
      cabaiRawit: 30,    // % - Bisa diubah 10-50
      jerukSiam: 30,     // %
      bawangMerah: 30    // %
    }
  </pre>
  <p>Nilai lebih rendah = lebih sensitif (alert lebih sering)</p>
  <p>Nilai lebih tinggi = lebih toleran (alert lebih jarang)</p>
</section>

<section id="customization">
  <h2>5. CUSTOMIZATION & LANJUTAN</h2>
  <h3>5.1 Menambah Komoditas</h3>
  <p>Untuk menambah komoditas baru, tambahkan kolom di Excel files dan ubah fungsi <code>parseExcelContent</code> di Code.gs untuk mengenali nama file baru.</p>

  <h3>5.2 Menyesuaikan Wilayah</h3>
  <p>Secara default monitoring untuk <b>Jawa Timur (Jatim)</b>. Untuk mengubah, ubah variabel <code>CONFIG.provinceName</code> di Code.gs.</p>

  <h3>5.3 Integrasi Lain</h3>
  <p>Sistem dapat diintegrasikan dengan:</p>
  <ul>
    <li>Google Data Studio untuk visualisasi lebih lanjut</li>
    <li>Google Calendar untuk jadwal pemantauan</li>
    <li>Email notifications sebagai backup Telegram</li>
    <li>Google Sheets protected ranges untuk shared access</li>
  </ul>
</section>

<section id="maintenance">
  <h2>6. PENJAGAAN & MAINTENANCE</h2>
  <ul>
    <li>Jalankan <code>initializeUASEVDProject()</code> minimal setiap bulan sekali untuk update data</li>
    <li>Periksa kesehatan Telegram bot setiap bulan</li>
    <li>Update threshold jika produksi berubah secara signifikan</li>
    <li>Backup spreadsheet data secara berkala</li>
    <li>Monitor error log di Apps Script Editor</li>
  </ul>
</section>

<footer>
  <p>UASEVD Project - Sistem Monitoring Produksi LPPV Jawa Timur</p>
  <p>Berdasarkan data dari: mairendraap/UASEVD (GitHub)</p>
  <p>Tutorial dihasilkan otomatis oleh Google Apps Script</p>
  <p>Developed by <strong>Herdan Wahyu</strong></p>
</footer>
</uasevd-tutorial>
`;
    
    // Buat dan download sebagai dokumen
    const htmlOutput = HtmlService.createHtmlOutput(docContent);
    
    // Set MIME type dan prompt download
    const blob = htmlOutput.getBlob().setName(`UASEVD_Tutorial_${timestamp.getFullYear()}.html`);
    
    // Buat file di Drive
    DriveApp.createFile(blob);
    
    Logger.log("📄 Tutorial Word/HTML berhasil dibuat dan disimpan di Drive");
    
    // Coba konversi ke format yang lebih baik
    try {
      // Coba buat sebagai HTML tampilan yang rapi
      const htmlDoc = HtmlService.createHtmlOutput(docContent);
      htmlDoc.setTitle("UASEVD Tutorial - Sistem Monitoring Produksi");
      SpreadsheetApp.getActiveSpreadsheet().insertSheet().setTitle("Tutorial_Doc");
      // Simpan HTML ke sheet (bukan konversi full Word)
      SpreadsheetApp.getActiveSpreadsheet()
        .getSheetByName("Tutorial_Doc")
        .getRange(1, 1, htmlDoc.getContent().split('\n').length, 1)
        .setValues(htmlDoc.getContent().split('\n').map(row => [row]));
      
      Logger.log("✅ Konten tutorial disimpan ke spreadsheet");
    } catch (e) {
      Logger.log("⚠️ Simpan tutorial ke spreadsheet: " + e.message);
    }
    
    return true;
  } catch (error) {
    Logger.log("❌ Error generate tutorial: " + error.message);
    generateMinimalTutorial();
    return false;
  }
}

/**
 * Generate tutorial minimal jika ada error
 */
function generateMinimalTutorial() {
  const minimalDoc = `
<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>UASEVD Tutorial</title></head>
<body>
  <h1>UASEVD Dashboard & Telegram Alert System</h1>
  <p>Tutorial lengkap tersedia di Google Apps Script Editor.</p>
  <p>Jalankan <code>initializeUASEVDProject()</code> untuk memulai.</p>
</body></html>
`;
  const blob = Utilities.newBlob(minimalDoc, "text/html", "UASEVD_Tutorial_Minimal.html");
  DriveApp.createFile(blob);
  Logger.log("✅ Minimal tutorial created");
}

// ==========================================
// === TEST & VALIDASI ===
// ==========================================

/**
 * Fungsi utilitas: Tampilkan toast (kompatibel dengan/null-safe)
 * @param {string} message - Pesan yang akan ditampilkan
 * @param {string} title - Judul toast
 */
function showToast(message, title) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ss) {
    try {
      ss.toast(message, title).setTimeout(10000);
    } catch (e) {
      // Spreadsheet mungkin tidak bisa menampilkan toast di konteks ini
      Logger.log(title + ": " + message);
    }
  } else {
    // Jika tidak ada spreadsheet terbuka, log ke console
    Logger.log(title + ": " + message);
  }
}

/**
 * Test utama konfigurasi lengkap (Login + Dashboard + Telegram)
 */
function testMainSetup() {
  const result = validateConfiguration();
  showToast(result, "UASEVD Test Result");
  return result;
}

/**
 * Test koneksi Telegram
 */
function testTelegramSetup() {
  const result = testTelegramConnection();
  showToast(result, "Telegram Test");
  return result;
}

/**
 * Test fitur login web app
 */
function testWebLogin() {
  // Test cek login
  const result = loginCheck('admin', 'admin');
  if (result === 'success') {
    showToast('✅ Login berhasil: admin/admin', "Web Login Test");
  } else {
    showToast('❌ Login gagal', "Web Login Test");
  }
  return result;
}

/**
 * Test fitur dashboard creation
 */
function testDashboardCreation() {
  // Jalankan inisialisasi project
  const result = initializeUASEVDProject();
  showToast(result.substring(0, 80), "Dashboard Test");
  return result;
}

/**
 * Test analysisis data
 */
function testDataAnalysis() {
  // Data contoh untuk test
  const testData = [
    { nama: "Test", data: [
      { tahun: 2016, produksi: 1500000, sumber: "Test" },
      { tahun: 2017, produksi: 1600000, sumber: "Test" },
      { tahun: 2018, produksi: 800000, sumber: "Test" },
      { tahun: 2019, produksi: 900000, sumber: "Test" }
    ]}
  ];
  
  const alerts = analyzeProductionData(testData);
  showToast("Data test berhasil! Ditemukan " + alerts.length + " alert(s)", "Data Test");
  
  // Tampilkan pesan alert
  alerts.forEach(a => {
    showToast(a.msg, a.tipe);
  });
  
  return "✅ Test data berhasil";
}

/**
 * Test trigger alert manual ke Telegram
 */
function testTriggerAlertManual() {
  // Kirim alert test manual
  if (CONFIG.telegramToken === '' || CONFIG.telegramChatId === '') {
    showToast("❌ Token dan Chat ID belum diisi!", "Test Manual");
    return "❌ Token dan Chat ID belum diisi!";
  }
  
  const baseUrl = `https://api.telegram.org/bot${CONFIG.telegramToken}`;
  const message = '🔧 Test Manual: Alert sistem UASEVD sedang aktif. Semua fungsi berjalan dengan baik!';
  
  const params = {
    method: "sendMessage",
    chat_id: CONFIG.telegramChatId,
    text: message,
    parse_mode: "HTML"
  };
  
  try {
    const url = baseUrl + "/sendMessage";
    const options = {
      method: "post",
      payload: params,
      muteHttpExceptions: true
    };
    
    const response = UrlFetchApp.fetch(url, options);
    const result = JSON.parse(response.getContentText());
    
    if (result.ok) {
      showToast('✅ Alert manual terkirim ke Telegram!', "Test Manual");
      return "✅ Alert manual terkirim ke Telegram";
    } else {
      showToast("❌ Gagal kirim: " + (result.description || ''), "Test Manual");
      return "❌ Gagal kirim: " + (result.description || '');
    }
  } catch (e) {
    showToast("❌ Error: " + e.message, "Test Manual");
    return "❌ Error: " + e.message;
  }
}

/**
 * Validasi konfigurasi
 */
function validateConfiguration() {
  let status = "✅ CONFIGURATION CHECKLIST\n\n";
  
  status += "• Telegram Token: " + (CONFIG.telegramToken ? "DISETEL" : "BELUM DISETEL ❌") + "\n";
  status += "• Telegram Chat ID: " + (CONFIG.telegramChatId ? "DISETEL" : "BELUM DISETEL ❌") + "\n";
  status += "• Excel Files URLs: " + CONFIG.excelFiles.filter(f => f.url).length + "/" + CONFIG.excelFiles.length + " terisi\n";
  
  // Cek spreadsheet - bisa null jika dijalankan dari editor tanpa spreadsheet terbuka
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheetName = ss ? ss.getName() : "Belum terhubung ke spreadsheet";
  status += "• Dashboard Sheet: " + sheetName + "\n";
  status += "• Province: " + CONFIG.provinceName + "\n";
  status += "• Thresholds: " + JSON.stringify(CONFIG.alertThresholds) + "\n";
  
  const filled = CONFIG.telegramToken !== '' && CONFIG.telegramChatId !== '' && CONFIG.excelFiles.some(f => f.url);
  
  status += "\n" + (filled ? "🚀 Siap dijalankan!" : "⚠️ Lengkapi konfigurasi terlebih dahulu");
  
  // Gunakan fungsi showToast yang sudah dibuat untuk kompatibilitas null-safe
  showToast(status, "UASEVD Config Status");
  
  Logger.log(status);
  return status;
}

/**
 * Test koneksi Telegram
 */
function testTelegramConnection() {
  if (CONFIG.telegramToken === '' || CONFIG.telegramChatId === '') {
    return "❌ Token dan Chat ID belum diisi!";
  }
  
  const url = `https://api.telegram.org/bot${CONFIG.telegramToken}/getMe`;
  try {
    const response = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
    const result = JSON.parse(response.getContentText());
    
    if (result.ok && result.result.username) {
      return `✅ Bot terverifikasi: @${result.result.username}\nSilakan kirim pesan ke bot untuk test Chat ID`;
    } else {
      return "❌ Bot tidak valid. Periksa token.";
    }
  } catch (e) {
    return "❌ Error koneksi: " + e.message;
  }
}