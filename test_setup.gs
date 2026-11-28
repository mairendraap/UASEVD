// Test Script untuk Validasi UASEVD Project dengan Login Web
// Jalankan dari Google Apps Script Editor: Functions > testSetup

/**
 * Test utama konfigurasi lengkap (Login + Dashboard + Telegram)
 */
function testMainSetup() {
  const result = validateConfiguration();
  MaterialAppUi.showToast(result, { title: "UASEVD Test Result", timeout: 10000 });
  return result;
}

/**
 * Test koneksi Telegram
 */
function testTelegramSetup() {
  const result = testTelegramConnection();
  MaterialAppUi.showToast(result, { title: "Telegram Test", timeout: 8000 });
  return result;
}

/**
 * Test fitur login web app
 */
function testWebLogin() {
  // Test cek login
  const result = loginCheck('admin', 'admin');
  if (result === 'success') {
    MaterialAppUi.showToast('✅ Login berhasil: admin/admin', { title: "Web Login Test", timeout: 5000 });
  } else {
    MaterialAppUi.showToast('❌ Login gagal', { title: "Web Login Test", timeout: 5000 });
  }
  return result;
}

/**
 * Test fitur dashboard creation
 */
function testDashboardCreation() {
  // Jalankan inisialisasi project
  const result = initializeUASEVDProject();
  MaterialAppUi.showToast(result.substring(0, 100), { title: "Dashboard Test", timeout: 8000 });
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
  MaterialAppUi.showToast(
    "Data test berhasil! Ditemukan " + alerts.length + " alert(s)", 
    { title: "Data Test", timeout: 8000 }
  );
  
  // Tampilkan pesan alert
  alerts.forEach(a => {
    MaterialAppUi.showToast(a.msg, { title: a.tipe, timeout: 5000 });
  });
  
  return "✅ Test data berhasil";
}

/**
 * Test trigger alert manual ke Telegram
 */
function testTriggerAlertManual() {
  // Kirim alert test manual
  if (CONFIG.telegramToken === '' || CONFIG.telegramChatId === '') {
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
      MaterialAppUi.showToast('✅ Alert manual terkirim ke Telegram!', { title: "Test Manual", timeout: 5000 });
      return "✅ Alert manual terkirim ke Telegram";
    } else {
      return "❌ Gagal kirim: " + (result.description || 'Unknown');
    }
  } catch (e) {
    return "❌ Error: " + e.message;
  }
}