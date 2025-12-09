
import { FormConfig } from '../types';

export const generateServerCode = () => {
  return `/* 
  KODE SERVER (Code.gs)
  Versi: Universal Stable v1.1 (Fix Syntax Error)
  
  Tugas: Menerima data dari Index.html dan menyimpannya ke Google Sheet.
*/

function doGet(e) {
  // Menampilkan file Index.html saat link dibuka
  try {
    return HtmlService.createHtmlOutputFromFile('Index')
        .setTitle('Form Laporan Sales')
        .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
        .addMetaTag('viewport', 'width=device-width, initial-scale=1');
  } catch (e) {
    return ContentService.createTextOutput("Error: File 'Index' tidak ditemukan. Pastikan Anda membuat file HTML bernama 'Index' (tanpa .html) dan paste kodenya.");
  }
}

function doPost(e) {
  // Menerima data via API (jika ada)
  return handleData(e.postData.contents);
}

// Fungsi penerima data dari sisi Client (Index.html)
function processForm(formObject) {
  // Convert object ke JSON string agar sama formatnya dengan doPost
  return handleData(JSON.stringify(formObject));
}

function handleData(jsonString) {
  var lock = LockService.getScriptLock();
  lock.tryLock(10000); // Tunggu antrian maksimal 10 detik

  try {
    var doc = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = doc.getActiveSheet();
    
    // Parse data
    var data = JSON.parse(jsonString);
    var timestamp = new Date();
    
    // 1. SIAPKAN HEADER (Jika sheet kosong)
    var headers = [];
    if (sheet.getLastColumn() > 0) {
       headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    }
    
    if (headers.length === 0 || headers[0] === "") {
       headers = ["Timestamp", "GPS Location"];
       // Ambil key dari data sebagai header
       for (var key in data) {
         if (key !== 'location' && key !== 'timestamp' && key !== '_timestamp') {
           headers.push(key);
         }
       }
       sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    }
    
    // 2. SIAPKAN BARIS BARU
    var newRow = [];
    for (var i = 0; i < headers.length; i++) {
      var header = headers[i];
      var cellValue = "";
      
      if (header === "Timestamp") {
        cellValue = timestamp;
      } 
      else if (header === "GPS Location") {
        cellValue = data.location ? data.location.googleMapsUrl : "-";
      } 
      else {
        var val = data[header];
        
        // Cek tipe data
        if (Array.isArray(val)) {
           // Handle Array (Product Focus)
           if (val.length > 0 && typeof val[0] === 'object') {
              // Menggunakan String.fromCharCode(10) untuk baris baru agar tidak error Syntax
              cellValue = val.map(function(v) { 
                 return (v.product || '-') + " [OA:" + (v.oa||0) + ", Rp " + (v.omset||0) + "]"; 
              }).join(" | " + String.fromCharCode(10));
           } else {
              cellValue = val.join(", ");
           }
        } 
        else if (typeof val === 'string' && val.indexOf('data:image') === 0) {
           // Handle Gambar
           cellValue = "Image Saved (View in App)"; 
        } 
        else {
           cellValue = val;
        }
      }
      newRow.push(cellValue);
    }
    
    // 3. SIMPAN KE SHEET
    sheet.appendRow(newRow);
    
    return { status: 'success', message: 'Data tersimpan di baris ' + sheet.getLastRow() };
    
  } catch (e) {
    return { status: 'error', message: e.toString() };
  } finally {
    lock.releaseLock();
  }
}
`;
};

export const generateClientHtml = (config: FormConfig) => {
  // Kita inject JSON config secara aman ke dalam string HTML
  const configJson = JSON.stringify(config, null, 2);

  return `<!DOCTYPE html>
<!-- 
  KODE TAMPILAN (Index.html)
  Versi: Universal Template v1.1
  
  Cara Pakai:
  1. Copy kode ini ke file "Index.html" di Google Apps Script.
  2. JANGAN UBAH code Javascript di bawah, kecuali Anda paham coding.
  3. Konfigurasi Form ada di variabel "APP_CONFIG" di bawah ini.
-->
<html>
<head>
  <base target="_top">
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>Laporan Sales</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0/css/all.min.css" rel="stylesheet">
  <style>
    /* Custom Styles */
    body { -webkit-tap-highlight-color: transparent; }
    .input-field { width: 100%; padding: 10px 12px; border: 1px solid #d1d5db; border-radius: 0.5rem; outline: none; transition: all 0.2s; }
    .input-field:focus { border-color: #16a34a; ring: 2px; --tw-ring-color: #bbf7d0; }
    .btn-primary { background-color: #16a34a; color: white; font-weight: bold; padding: 12px; border-radius: 0.5rem; width: 100%; display: flex; justify-content: center; align-items: center; gap: 8px; transition: background 0.2s; }
    .btn-primary:active { transform: scale(0.98); }
    .btn-primary:disabled { opacity: 0.7; cursor: not-allowed; }
    .loading-overlay { position: fixed; inset: 0; background: rgba(255,255,255,0.9); z-index: 50; display: flex; flex-direction: column; align-items: center; justify-content: center; }
    .spinner { width: 40px; height: 40px; border: 4px solid #f3f3f3; border-top: 4px solid #16a34a; border-radius: 50%; animation: spin 1s linear infinite; }
    @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
  </style>
</head>
<body class="bg-gray-100 min-h-screen font-sans text-gray-800">

  <!-- APP CONTAINER -->
  <div id="app" class="max-w-xl mx-auto bg-white min-h-screen sm:min-h-0 sm:my-8 sm:rounded-xl shadow-lg overflow-hidden border-t-8 border-green-600 hidden">
    
    <!-- HEADER -->
    <div class="p-6 border-b border-gray-100 bg-white">
      <h1 id="title" class="text-2xl font-bold text-gray-900">Loading...</h1>
      <p id="description" class="text-gray-600 text-sm mt-2 whitespace-pre-wrap"></p>
    </div>

    <!-- FORM -->
    <form id="salesForm" class="p-6 space-y-6">
      <div id="formFields" class="space-y-5">
        <!-- Field akan digenerate otomatis disini oleh Javascript -->
      </div>

      <!-- LOCATION STATUS -->
      <div class="bg-blue-50 p-3 rounded text-center text-xs text-blue-800 hidden" id="locStatus">
        <i class="fas fa-satellite-dish animate-pulse"></i> Mengambil data GPS...
      </div>

      <!-- SUBMIT BUTTON -->
      <div class="pt-4">
        <button type="submit" id="submitBtn" class="btn-primary shadow-lg">
          <span>Kirim Laporan</span> <i class="fab fa-whatsapp text-xl"></i>
        </button>
      </div>
    </form>
    
    <!-- FOOTER -->
    <div class="bg-gray-50 p-4 text-center text-xs text-gray-400 border-t">
      Powered by Visit Report System
    </div>
  </div>

  <!-- LOADING SCREEN -->
  <div id="loader" class="loading-overlay">
    <div class="spinner mb-4"></div>
    <div class="text-green-700 font-bold animate-pulse">Memuat Aplikasi...</div>
  </div>

  <!-- JAVASCRIPT LOGIC -->
  <script>
    // ==========================================
    // 1. KONFIGURASI FORM (DI-INJECT DARI REACT)
    // ==========================================
    const APP_CONFIG = ${configJson};
    const NL = String.fromCharCode(10); // Safe Newline

    // ==========================================
    // 2. LOGIKA APLIKASI
    // ==========================================
    
    // State Data
    const formData = {};
    let locationData = null;

    // Saat Halaman Siap
    window.addEventListener('DOMContentLoaded', () => {
       initApp();
    });

    function initApp() {
       try {
         // Set Judul & Deskripsi
         document.getElementById('title').innerText = APP_CONFIG.title;
         document.getElementById('description').innerText = APP_CONFIG.description;
         document.title = APP_CONFIG.title;

         // Render Field
         const container = document.getElementById('formFields');
         container.innerHTML = ''; // Reset

         APP_CONFIG.fields.forEach(field => {
            const wrapper = document.createElement('div');
            
            // Label
            const label = document.createElement('label');
            label.className = "block text-sm font-medium text-gray-700 mb-1";
            label.innerHTML = field.label + (field.required ? ' <span class="text-red-500">*</span>' : '');
            wrapper.appendChild(label);

            // Input Element render based on type
            let inputEl;

            if (field.type === 'PRODUCT_FOCUS_MULTI') {
               // Special Renderer for Product Focus
               inputEl = createProductFocusWidget(field);
            } else if (field.type === 'DROPDOWN') {
               inputEl = document.createElement('select');
               inputEl.className = 'input-field bg-white';
               inputEl.required = field.required;
               inputEl.innerHTML = '<option value="" disabled selected>-- Pilih --</option>';
               (field.options || []).forEach(opt => {
                  if(opt) inputEl.add(new Option(opt, opt));
               });
               inputEl.onchange = (e) => updateData(field.id, e.target.value);
            } else if (field.type === 'IMAGE') {
               inputEl = document.createElement('div');
               inputEl.innerHTML = \`
                 <label class="block w-full p-3 border-2 border-dashed border-gray-300 rounded-lg text-center cursor-pointer hover:bg-gray-50 transition-colors">
                    <input type="file" accept="image/*" capture="environment" class="hidden" onchange="handleImage(this, '\${field.id}')">
                    <div id="preview-\${field.id}" class="text-gray-500 text-sm">
                       <i class="fas fa-camera text-2xl mb-1 text-gray-400"></i><br>Ambil Foto
                    </div>
                 </label>
               \`;
            } else if (field.type === 'CALCULATED') {
               inputEl = document.createElement('input');
               inputEl.className = 'input-field bg-gray-100 text-right font-bold';
               inputEl.readOnly = true;
               inputEl.id = 'field-' + field.id;
               inputEl.placeholder = "Auto Hitung";
            } else if (field.type === 'TEXTAREA') {
               inputEl = document.createElement('textarea');
               inputEl.className = 'input-field';
               inputEl.rows = 3;
               inputEl.placeholder = field.placeholder || '';
               inputEl.required = field.required;
               inputEl.oninput = (e) => updateData(field.id, e.target.value);
            } else {
               // Default (Text, Number, Date)
               inputEl = document.createElement('input');
               inputEl.type = field.type === 'NUMBER' ? 'number' : (field.type === 'DATE' ? 'date' : 'text');
               inputEl.className = 'input-field';
               inputEl.placeholder = field.placeholder || '';
               inputEl.required = field.required;
               
               // Logic kalkulasi khusus
               if(field.id === 'total_visit' || field.id === 'ec_count') {
                  inputEl.oninput = (e) => { 
                     updateData(field.id, e.target.value);
                     calcEcRate();
                  };
               } else {
                  inputEl.oninput = (e) => updateData(field.id, e.target.value);
               }
            }

            wrapper.appendChild(inputEl);
            container.appendChild(wrapper);
         });

         // Tampilkan App
         document.getElementById('loader').classList.add('hidden');
         document.getElementById('app').classList.remove('hidden');

       } catch (err) {
         alert("Gagal memuat form: " + err.message);
       }
    }

    // --- Helper Functions ---

    function updateData(key, val) {
       formData[key] = val;
    }

    function calcEcRate() {
       const total = parseFloat(formData['total_visit'] || 0);
       const ec = parseFloat(formData['ec_count'] || 0);
       let rate = "0%";
       if(total > 0) rate = ((ec/total)*100).toFixed(1) + "%";
       
       // Update UI dan Data
       const el = document.getElementById('field-ec_per_visit');
       if(el) el.value = rate;
       formData['ec_per_visit'] = rate;
    }

    function handleImage(input, fieldId) {
       if (input.files && input.files[0]) {
          const file = input.files[0];
          const reader = new FileReader();
          reader.onload = function(e) {
             const img = new Image();
             img.src = e.target.result;
             img.onload = function() {
                // Resize Canvas
                const canvas = document.createElement('canvas');
                const MAX = 800;
                let w = img.width, h = img.height;
                if (w > h) { if (w > MAX) { h *= MAX/w; w = MAX; } }
                else { if (h > MAX) { w *= MAX/h; h = MAX; } }
                
                canvas.width = w; canvas.height = h;
                canvas.getContext('2d').drawImage(img, 0, 0, w, h);
                const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
                
                // Save Data
                formData[fieldId] = dataUrl;
                
                // Update Preview
                document.getElementById('preview-' + fieldId).innerHTML = 
                   '<img src="'+dataUrl+'" class="h-32 mx-auto object-cover rounded shadow border border-white">';
             }
          }
          reader.readAsDataURL(file);
       }
    }

    function createProductFocusWidget(field) {
        const container = document.createElement('div');
        container.className = "bg-gray-50 p-3 rounded border border-gray-200 space-y-3";
        
        // Internal state for this field
        const rows = [{product:'', oa:'', omset:''}];
        formData[field.id] = rows;

        const renderRows = () => {
           container.innerHTML = '';
           rows.forEach((row, idx) => {
              const rowDiv = document.createElement('div');
              rowDiv.className = "bg-white p-3 rounded shadow-sm border border-gray-100";
              
              const title = document.createElement('div');
              title.className = "text-xs font-bold text-gray-400 mb-2 flex justify-between";
              title.innerHTML = '<span>PRODUK #' + (idx+1) + '</span>';
              if(rows.length > 1) {
                 const delBtn = document.createElement('span');
                 delBtn.innerHTML = '<i class="fas fa-trash text-red-400 cursor-pointer"></i>';
                 delBtn.onclick = () => { rows.splice(idx, 1); renderRows(); };
                 title.appendChild(delBtn);
              }
              rowDiv.appendChild(title);

              // Select
              const sel = document.createElement('select');
              sel.className = "input-field text-sm mb-2";
              sel.innerHTML = '<option value="">-- Pilih Produk --</option>';
              (field.options||[]).forEach(opt => {
                 const o = new Option(opt, opt);
                 if(row.product === opt) o.selected = true;
                 sel.add(o);
              });
              sel.onchange = (e) => { row.product = e.target.value; updateData(field.id, rows); };
              rowDiv.appendChild(sel);

              // Inputs OA & Omset
              const grid = document.createElement('div');
              grid.className = "grid grid-cols-2 gap-2";
              
              const oaInput = document.createElement('input');
              oaInput.type = "number"; oaInput.placeholder = "Jml OA";
              oaInput.className = "input-field text-sm";
              oaInput.value = row.oa;
              oaInput.oninput = (e) => { row.oa = e.target.value; updateData(field.id, rows); };
              
              const omsetInput = document.createElement('input');
              omsetInput.type = "number"; omsetInput.placeholder = "Omset (Rp)";
              omsetInput.className = "input-field text-sm";
              omsetInput.value = row.omset;
              omsetInput.oninput = (e) => { row.omset = e.target.value; updateData(field.id, rows); };

              grid.appendChild(oaInput);
              grid.appendChild(omsetInput);
              rowDiv.appendChild(grid);
              container.appendChild(rowDiv);
           });

           // Add Btn
           const addBtn = document.createElement('button');
           addBtn.type = "button";
           addBtn.className = "w-full py-2 text-sm text-blue-600 border border-dashed border-blue-300 rounded hover:bg-blue-50";
           addBtn.innerHTML = "+ Tambah Produk Lain";
           addBtn.onclick = () => { rows.push({product:'', oa:'', omset:''}); renderRows(); };
           container.appendChild(addBtn);
        };

        renderRows();
        return container;
    }

    // ==========================================
    // 3. SUBMIT HANDLER
    // ==========================================
    document.getElementById('salesForm').onsubmit = function(e) {
       e.preventDefault();
       const btn = document.getElementById('submitBtn');
       const statusDiv = document.getElementById('locStatus');
       
       // 1. UI Loading
       btn.disabled = true;
       btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Menyimpan...';
       statusDiv.classList.remove('hidden');

       // 2. Get Location
       if(navigator.geolocation) {
          navigator.geolocation.getCurrentPosition(
             (pos) => {
                locationData = {
                   lat: pos.coords.latitude,
                   lng: pos.coords.longitude,
                   googleMapsUrl: 'https://maps.google.com/?q=' + pos.coords.latitude + ',' + pos.coords.longitude
                };
                sendData();
             },
             (err) => {
                console.warn("GPS Error", err);
                locationData = null;
                sendData(); // Tetap kirim meski tanpa GPS
             },
             { enableHighAccuracy: true, timeout: 5000 }
          );
       } else {
          locationData = null;
          sendData();
       }
    };

    function sendData() {
       const payload = { ...formData, location: locationData };

       // 3. Kirim ke Server Google Sheet
       google.script.run
         .withSuccessHandler(onSuccess)
         .withFailureHandler(onFailure)
         .processForm(payload);
    }

    function onSuccess(response) {
       // 4. Buka WhatsApp
       redirectToWA();
       
       // Reset UI
       document.getElementById('salesForm').reset();
       document.getElementById('submitBtn').innerHTML = '<i class="fas fa-check"></i> Terkirim!';
       setTimeout(() => {
          document.getElementById('submitBtn').disabled = false;
          document.getElementById('submitBtn').innerHTML = '<span>Kirim Laporan</span> <i class="fab fa-whatsapp text-xl"></i>';
          document.getElementById('locStatus').classList.add('hidden');
       }, 3000);
    }

    function onFailure(err) {
       alert("Gagal simpan ke Sheet: " + err);
       // Tetap buka WA sebagai backup
       redirectToWA();
       document.getElementById('submitBtn').disabled = false;
    }

    function redirectToWA() {
       let msg = "*" + APP_CONFIG.title + "*" + NL;
       msg += "---------------------------" + NL;
       if(locationData) msg += "📍 Lokasi: " + locationData.googleMapsUrl + NL;
       msg += "📅 Waktu: " + new Date().toLocaleString('id-ID') + NL;
       msg += "---------------------------" + NL;

       APP_CONFIG.fields.forEach(f => {
          const val = formData[f.id];
          if(f.type === 'IMAGE') {
             msg += "*" + f.label + "*:" + NL + "📸 [Foto Tersimpan di Database]" + NL;
          } else if (f.type === 'PRODUCT_FOCUS_MULTI') {
             msg += "*" + f.label + "*:" + NL;
             if(Array.isArray(val)) {
                val.forEach((v, i) => {
                   if(v.product) msg += (i+1) + ". " + v.product + NL + "   └ OA: " + v.oa + " | Rp " + parseInt(v.omset||0).toLocaleString('id-ID') + NL;
                });
             }
          } else {
             msg += "*" + f.label + "*: " + (val || '-') + NL;
          }
       });
       msg += "---------------------------" + NL + "_Dikirim via App Sales_";

       const encoded = encodeURIComponent(msg);
       let url = "";
       if (APP_CONFIG.useGroupMode) {
          url = "https://wa.me/?text=" + encoded;
       } else {
          // Automatic phone cleaning logic
          var cleanPhone = (APP_CONFIG.targetPhone || "").replace(/[^0-9]/g, '');
          url = "https://wa.me/" + cleanPhone + "?text=" + encoded;
       }
       
       // Buka WA
       window.open(url, '_blank');
    }
  </script>
</body>
</html>`;
};
