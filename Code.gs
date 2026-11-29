function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Monitoring Produksi Pertanian Provinsi Jawa Timur')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function getSpreadsheet() {
  return SpreadsheetApp.getActiveSpreadsheet();
}

// ==========================================
// 1. AUTENTIKASI & MANAJEMEN USER (RBAC)
// ==========================================

function authenticateUser(username, password) {
  try {
    const ss = getSpreadsheet();
    const sheet = ss.getSheetByName('Users');
    if (!sheet) {
      return { success: false, message: 'Sheet "Users" tidak ditemukan di Spreadsheet!' };
    }
    const data = sheet.getDataRange().getValues();
    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      if (String(row[0]).trim() === String(username).trim() && String(row[1]).trim() === String(password).trim()) {
        if (String(row[7]).trim().toLowerCase() !== 'aktif') {
          return { success: false, message: 'Akun Anda berstatus Nonaktif. Hubungi Administrator.' };
        }
        return {
          success: true,
          user: {
            username: String(row[0]),
            nama: String(row[2]),
            role: String(row[3]),
            aksesDashboard: row[4] === true || String(row[4]).toUpperCase() === 'TRUE',
            aksesForecasting: row[5] === true || String(row[5]).toUpperCase() === 'TRUE',
            aksesLaporan: row[6] === true || String(row[6]).toUpperCase() === 'TRUE',
            status: String(row[7])
          }
        };
      }
    }
    return { success: false, message: 'Username atau Password salah!' };
  } catch (err) {
    return { success: false, message: 'Error Server: ' + err.message };
  }
}

function getAllUsers() {
  const sheet = getSpreadsheet().getSheetByName('Users');
  const data = sheet.getDataRange().getValues();
  const users = [];
  for (let i = 1; i < data.length; i++) {
    if (!data[i][0]) continue;
    users.push({
      username: String(data[i][0]),
      password: String(data[i][1]),
      nama: String(data[i][2]),
      role: String(data[i][3]),
      aksesDashboard: data[i][4] === true || String(data[i][4]).toUpperCase() === 'TRUE',
      aksesForecasting: data[i][5] === true || String(data[i][5]).toUpperCase() === 'TRUE',
      aksesLaporan: data[i][6] === true || String(data[i][6]).toUpperCase() === 'TRUE',
      status: String(data[i][7])
    });
  }
  return users;
}

function saveUser(userObj) {
  const sheet = getSpreadsheet().getSheetByName('Users');
  const data = sheet.getDataRange().getValues();
  let rowIndex = -1;
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim().toLowerCase() === String(userObj.username).trim().toLowerCase()) {
      rowIndex = i + 1;
      break;
    }
  }

  const rowValues = [
    String(userObj.username).trim(),
    String(userObj.password).trim(),
    String(userObj.nama).trim(),
    String(userObj.role),
    Boolean(userObj.aksesDashboard),
    Boolean(userObj.aksesForecasting),
    Boolean(userObj.aksesLaporan),
    String(userObj.status || 'Aktif')
  ];

  if (rowIndex > 0) {
    sheet.getRange(rowIndex, 1, 1, 8).setValues([rowValues]);
    return { success: true, message: 'Data pegawai berhasil diperbarui.' };
  } else {
    sheet.appendRow(rowValues);
    return { success: true, message: 'Pegawai baru berhasil ditambahkan.' };
  }
}

function deleteUser(username) {
  if (String(username).trim().toLowerCase() === 'admin') {
    return { success: false, message: 'Akun Superuser Admin tidak dapat dihapus!' };
  }
  const sheet = getSpreadsheet().getSheetByName('Users');
  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim().toLowerCase() === String(username).trim().toLowerCase()) {
      sheet.deleteRow(i + 1);
      return { success: true, message: 'User berhasil dihapus.' };
    }
  }
  return { success: false, message: 'User tidak ditemukan.' };
}

// ==========================================
// 2. AMBIL DATA PRODUKSI & KOORDINAT
// ==========================================
function getInitialDataset() {
  const ss = getSpreadsheet();
  const prodSheet = ss.getSheetByName('Data_Produksi');
  const koordSheet = ss.getSheetByName('Koordinat_Jatim');

  if (!prodSheet || !koordSheet) {
    throw new Error('Sheet "Data_Produksi" atau "Koordinat_Jatim" tidak ditemukan!');
  }

  const prodData = prodSheet.getDataRange().getValues();
  const koordData = koordSheet.getDataRange().getValues();

  const produksi = [];
  for (let i = 1; i < prodData.length; i++) {
    const r = prodData[i];
    if (!r[0]) continue;
    produksi.push({
      tahun: Number(r[0]),
      komoditas: String(r[1]),
      kode: String(r[2]),
      kabKota: String(r[3]),
      kecamatan: Number(r[4]) || 0,
      satuanLahan: String(r[5]),
      luasPanen: Number(r[6]) || 0,
      produksi: Number(r[7]) || 0,
      pvt: Number(r[8]) || 0,
      presensi: Number(r[9]) || 0
    });
  }

  const koordinat = {};
  for (let i = 1; i < koordData.length; i++) {
    const k = koordData[i];
    if (!k[0]) continue;
    koordinat[String(k[0])] = {
      kabKota: String(k[1]),
      lat: Number(k[2]),
      lng: Number(k[3])
    };
  }

  return { produksi: produksi, koordinat: koordinat };
}
// ==========================================
// 3. TELEGRAM ALERT SYSTEM & LOGGING
// ==========================================
const TELEGRAM_BOT_TOKEN = '9239367044:AAFDIMf1KoEQLJdRHRvdrUmMb3uwZnTNugQ';
const TELEGRAM_CHAT_ID = '7730208183';

function sendTelegramAlert(komoditas, tahun, pengirim) {
  try {
    if (TELEGRAM_BOT_TOKEN.indexOf('GANTI_') === 0 || TELEGRAM_CHAT_ID.indexOf('GANTI_') === 0) {
      return { success: false, message: 'BOT_TOKEN atau CHAT_ID belum diisi di Code.gs!' };
    }

    const ss = getSpreadsheet();
    const prodSheet = ss.getSheetByName('Data_Produksi');
    const data = prodSheet.getDataRange().getValues();

    const rows = [];
    for (let i = 1; i < data.length; i++) {
      const r = data[i];
      if (!r[0]) continue;
      if (String(r[1]) === String(komoditas) && Number(r[0]) === Number(tahun)) {
        rows.push({
          kabKota: String(r[3]),
          luasPanen: Number(r[6]) || 0,
          produksi: Number(r[7]) || 0,
          pvt: Number(r[8]) || 0
        });
      }
    }

    if (rows.length === 0) {
      return { success: false, message: 'Data tidak ditemukan untuk ' + komoditas + ' tahun ' + tahun };
    }

    // Hitung Rata-rata Produksi Provinsi Jawa Timur
    const totalProd = rows.reduce(function(sum, r) { return sum + r.produksi; }, 0);
    const avgJatim = totalProd / rows.length;

    // Filter Kab/Kota dengan Produksi > Rata-rata Jatim
    const aboveAvg = rows
      .filter(function(r) { return r.produksi > avgJatim; })
      .sort(function(a, b) { return b.produksi - a.produksi; });

    const fmt = function(n) {
      return Number(n).toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    };

    // Susun pesan format HTML untuk Telegram
    let msg = '<b>🚨 ALERT PRODUKSI DI ATAS RATA-rata JATIM</b>\n';
    msg += '━━━━━━━━━━━━━━━━━━━━━━\n';
    msg += '📌 <b>Komoditas:</b> ' + komoditas + '\n';
    msg += '📅 <b>Tahun:</b> ' + tahun + '\n';
    msg += '📊 <b>Rata-rata Jatim:</b> ' + fmt(avgJatim) + ' Ku\n';
    msg += '🏆 <b>Wilayah di Atas Rata-rata:</b> ' + aboveAvg.length + ' dari ' + rows.length + ' Kab/Kota\n\n';
    msg += '<b>Daftar Kabupaten/Kota:</b>\n';

    aboveAvg.forEach(function(r, idx) {
      const pct = avgJatim > 0 ? (((r.produksi - avgJatim) / avgJatim) * 100).toFixed(1) : '0.0';
      msg += (idx + 1) + '. <b>' + r.kabKota + '</b> — ' + fmt(r.produksi) + ' Ku (+' + pct + '%)\n';
    });

    msg += '\n🕒 <i>Dikirim oleh SIM-TANI JATIM (' + (pengirim || 'Sistem') + ')</i>\n';
    msg += '<i>Authorized by Davin Maulana Maheswara</i>';

    // Kirim ke Telegram Bot API
    const url = 'https://api.telegram.org/bot' + '9239367044:AAFDIMf1KoEQLJdRHRvdrUmMb3uwZnTNugQ' + '/sendMessage';
    const payload = {
      chat_id: '-5471444928',
      text: msg,
      parse_mode: 'HTML'
    };

    const res = UrlFetchApp.fetch(url, {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    });

    const resCode = res.getResponseCode();
    const statusText = resCode === 200 ? 'Berhasil' : ('Gagal (' + resCode + ')');

    // Catat ke sheet Log_Alert (buat otomatis jika belum ada)
    logTelegramAlert(ss, pengirim || 'Sistem', komoditas, tahun, avgJatim, aboveAvg.length, statusText);

    if (resCode === 200) {
      return {
        success: true,
        message: 'Alert berhasil dikirim ke Telegram! (' + aboveAvg.length + ' Kab/Kota di atas rata-rata ' + fmt(avgJatim) + ' Ku)'
      };
    } else {
      return { success: false, message: 'Gagal kirim Telegram: ' + res.getContentText() };
    }
  } catch (err) {
    return { success: false, message: 'Error Server: ' + err.message };
  }
}

function logTelegramAlert(ss, pengirim, komoditas, tahun, avgJatim, jmlWilayah, status) {
  let logSheet = ss.getSheetByName('Log_Alert');
  if (!logSheet) {
    logSheet = ss.insertSheet('Log_Alert');
    logSheet.appendRow(['Waktu', 'Pengirim', 'Komoditas', 'Tahun', 'Rata_Rata_Jatim_Ku', 'Jml_Wilayah_Diatas_Avg', 'Status']);
    logSheet.getRange(1, 1, 1, 7).setFontWeight('bold');
  }
  const waktu = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd HH:mm:ss');
  logSheet.appendRow([waktu, pengirim, komoditas, tahun, Number(avgJatim.toFixed(2)), jmlWilayah, status]);
} 