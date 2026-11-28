// Test Script untuk Validasi UASEVD Project dengan Login Web
// Jalankan dari Google Apps Script Editor: Functions > testSetup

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