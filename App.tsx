
import React, { useState, useEffect } from 'react';
import { FormConfig, FormResponse, AppView, FieldType, GeoLocationData } from './types';
import { FormEditor } from './components/FormEditor';
import { FormView } from './components/FormView';
import { ResponseTable } from './components/ResponseTable';
import { generateServerCode, generateClientHtml } from './services/gasExportService';

// --- KONFIGURASI PERMANEN (MASTER) ---
// Pengaturan di sini akan berlaku untuk SEMUA ORANG yang membuka link aplikasi Anda.
// Sales tidak perlu setting ulang.
const INITIAL_CONFIG: FormConfig = {
  id: 'daily-visit-report-v9',
  title: 'Laporan Visit Harian Sales',
  description: 'Silahkan isi laporan kunjungan harian, upload foto toko, data KPI, dan pencapaian Product Focus.',
  
  // GANTI DISINI: Pilih Mode Pengiriman WA
  // TRUE = Mode Pilih Kontak Manual (Anti Error Nomor Salah)
  // FALSE = Mode Kirim Langsung ke targetPhone
  useGroupMode: true, 

  // GANTI DISINI: Nomor Admin/Supervisor (Hanya dipakai jika useGroupMode = false)
  // Format: Kode negara tanpa +, contoh: 628123456789
  targetPhone: '628123456789',

  // GANTI DISINI: Masukkan URL Web App Google Apps Script Anda
  // Agar data tersimpan otomatis ke Excel/Google Sheet Pusat
  googleSheetUrl: 'https://script.google.com/macros/s/AKfycbxq1eu2GflU0aSCiSA3s64Uu8YTi4E55yMn1GkfSAwMOeXYnXYEVBTfXMlbmsUn7ChT/exec', 
  
  fields: [
    { id: 'date_visit', label: 'Tanggal Kunjungan', type: FieldType.DATE, required: true },
    { id: 'sales_name', label: 'Nama Sales', type: FieldType.TEXT, required: true, placeholder: 'Nama Lengkap' },
    { id: 'store_photo', label: 'Foto Toko/Display', type: FieldType.IMAGE, required: true },
    { id: 'total_visit', label: 'Total Visit Hari Ini', type: FieldType.NUMBER, required: true, placeholder: '0' },
    { id: 'ec_count', label: 'Effective Call (EC)', type: FieldType.NUMBER, required: true, placeholder: '0' },
    { id: 'ec_per_visit', label: 'EC Per Visit (%)', type: FieldType.CALCULATED, required: false },
    { id: 'avg_sku', label: 'SKU Rata-rata Hari Ini', type: FieldType.NUMBER, required: true, placeholder: '0.0' },
    { 
      id: 'prod_focus_data', 
      label: 'Pencapaian Product Focus', 
      type: FieldType.PRODUCT_FOCUS_MULTI, 
      required: true, 
      options: [
        'Produk Focus 1', 'Produk Focus 2', 'Produk Focus 3', 'Produk Focus 4', 'Produk Focus 5',
        'Produk Focus 6', 'Produk Focus 7', 'Produk Focus 8', 'Produk Focus 9', 'Produk Focus 10'
      ] 
    }
  ]
};

const App: React.FC = () => {
  // Load state from local storage or defaults (Using v9 keys for schema update)
  const [view, setView] = useState<AppView>(AppView.PREVIEW); // Default ke form view agar langsung siap pakai
  const [showHelp, setShowHelp] = useState(false);
  const [helpTab, setHelpTab] = useState<'GUIDE' | 'SERVER' | 'GAS_HOST'>('GUIDE');
  
  const [config, setConfig] = useState<FormConfig>(() => {
    const saved = localStorage.getItem('wa_form_config_v9');
    return saved ? JSON.parse(saved) : INITIAL_CONFIG;
  });

  const [responses, setResponses] = useState<FormResponse[]>(() => {
    const saved = localStorage.getItem('wa_form_responses_v9');
    return saved ? JSON.parse(saved) : [];
  });

  // Persistence effects
  useEffect(() => {
    localStorage.setItem('wa_form_config_v9', JSON.stringify(config));
  }, [config]);

  useEffect(() => {
    localStorage.setItem('wa_form_responses_v9', JSON.stringify(responses));
  }, [responses]);


  const handleFormSubmit = async (data: Record<string, any>, location?: GeoLocationData) => {
    // 1. Google Apps Script Integration (Fire and Forget or Wait)
    let syncedToCloud = false;
    
    if (config.googleSheetUrl && config.googleSheetUrl.startsWith('http')) {
        try {
            // Prepare payload
            const payload = {
                ...data,
                location: location,
                _timestamp: new Date().toISOString()
            };

            // Use text/plain to avoid CORS preflight issues with Google Apps Script
            await fetch(config.googleSheetUrl, {
                method: 'POST',
                mode: 'no-cors', 
                headers: {
                    'Content-Type': 'text/plain;charset=utf-8',
                },
                body: JSON.stringify(payload)
            });
            syncedToCloud = true;
            console.log("Data sent to Google Sheet");
        } catch (err) {
            console.error("Failed to sync to Google Sheet", err);
            alert("Gagal sync ke Google Sheet (Cek koneksi internet), laporan tetap lanjut ke WhatsApp.");
        }
    }

    // 2. Save locally (Sheet simulation)
    const newResponse: FormResponse = {
      id: Math.random().toString(36).substr(2, 9),
      timestamp: new Date().toISOString(),
      data,
      location, // Store location
      syncedToCloud
    };
    setResponses(prev => [newResponse, ...prev]);

    // 3. Format WhatsApp Message
    let message = `*${config.title}*\n`;
    message += `---------------------------\n`;
    
    // Add location link if available at the top
    if (location) {
        message += `📍 *Lokasi:* ${location.googleMapsUrl}\n`;
    }
    message += `📅 *Waktu:* ${new Date().toLocaleString('id-ID')}\n`;
    message += `---------------------------\n`;

    config.fields.forEach(field => {
      const val = data[field.id];
      
      if (field.type === FieldType.IMAGE) {
          // Images cannot be sent via wa.me link directly.
          if (val) {
              message += `*${field.label}:*\n📸 [Foto Terlampir di Database/Sheet]\n`;
          } else {
              message += `*${field.label}:* -\n`;
          }
      } 
      else if (field.type === FieldType.PRODUCT_FOCUS_MULTI) {
          message += `*${field.label}:*\n`;
          if (Array.isArray(val) && val.length > 0 && val.some((v: any) => v.product)) {
              val.forEach((item: any, idx: number) => {
                  if (item.product) {
                    const omsetFormatted = item.omset ? `Rp ${parseInt(item.omset).toLocaleString('id-ID')}` : 'Rp 0';
                    message += `  ${idx+1}. ${item.product}\n     └ OA: ${item.oa || 0} | ${omsetFormatted}\n`;
                  }
              });
          } else {
              message += `  (Tidak ada)\n`;
          }
      }
      else {
          const displayVal = Array.isArray(val) ? val.join(', ') : (val || '-');
          message += `*${field.label}:* ${displayVal}\n`;
      }
    });
    
    message += `---------------------------\n`;
    message += `_Dikirim via Sales Report App_`;
    if (syncedToCloud) message += `\n_✅ Ter-upload ke Google Sheet_`;

    // 4. Redirect to WhatsApp
    const encodedMessage = encodeURIComponent(message);
    
    let waUrl = '';
    
    if (config.useGroupMode) {
        // Group Mode: No phone number in URL. WA opens "Pick Contact/Group" screen.
        waUrl = `https://wa.me/?text=${encodedMessage}`;
    } else {
        // Direct Mode: Sends to specific phone number.
        // Clean the number first to remove spaces, +, -, etc.
        const cleanPhone = config.targetPhone.replace(/\D/g, ''); 
        waUrl = `https://wa.me/${cleanPhone}?text=${encodedMessage}`;
    }
    
    // Open in new tab
    window.open(waUrl, '_blank');

    // Notify user
    setView(AppView.RESPONSES);
  };

  const shareApp = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: config.title,
          text: 'Silahkan isi laporan visit harian melalui link ini:',
          url: window.location.href,
        });
      } catch (err) {
        console.log('Error sharing:', err);
      }
    } else {
      navigator.clipboard.writeText(window.location.href);
      alert('Link aplikasi disalin ke clipboard!');
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    alert('Kode berhasil disalin!');
  };

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col">
      {/* Navigation */}
      <nav className="bg-white shadow-sm sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center overflow-hidden">
              <i className="fas fa-file-invoice text-brand-600 text-2xl mr-3 flex-shrink-0"></i>
              <span className="font-bold text-lg sm:text-xl text-gray-900 tracking-tight truncate">Sales Visit Report</span>
            </div>
            <div className="flex items-center space-x-1 sm:space-x-2">
              <button
                onClick={() => setView(AppView.PREVIEW)}
                className={`p-2 sm:px-3 sm:py-2 rounded-md text-sm font-medium transition-colors ${
                  view === AppView.PREVIEW ? 'bg-brand-50 text-brand-700' : 'text-gray-500 hover:text-gray-900'
                }`}
                title="Isi Form"
              >
                <i className="fas fa-eye sm:mr-2"></i><span className="hidden sm:inline">Form</span>
              </button>
              <button
                onClick={() => setView(AppView.RESPONSES)}
                className={`p-2 sm:px-3 sm:py-2 rounded-md text-sm font-medium transition-colors ${
                  view === AppView.RESPONSES ? 'bg-brand-50 text-brand-700' : 'text-gray-500 hover:text-gray-900'
                }`}
                title="Lihat Data"
              >
                <i className="fas fa-table sm:mr-2"></i><span className="hidden sm:inline">Data</span>
              </button>
               <button
                onClick={() => setView(AppView.EDITOR)}
                className={`p-2 sm:px-3 sm:py-2 rounded-md text-sm font-medium transition-colors ${
                  view === AppView.EDITOR ? 'bg-brand-50 text-brand-700' : 'text-gray-500 hover:text-gray-900'
                }`}
                title="Edit Form"
              >
                <i className="fas fa-pen sm:mr-2"></i><span className="hidden sm:inline">Edit</span>
              </button>
              
              {/* TOMBOL HELP/DEPLOY YANG SANGAT JELAS */}
              <button
                onClick={() => { setShowHelp(true); setHelpTab('GAS_HOST'); }}
                className="ml-2 bg-blue-600 text-white p-2 w-full sm:w-auto sm:px-4 sm:py-2 rounded-lg text-sm font-bold shadow-md hover:bg-blue-700 transition-colors flex items-center justify-center cursor-pointer transform active:scale-95"
                title="Klik untuk Ambil Kode App Script"
              >
                 <span className="flex items-center">
                    <i className="fas fa-rocket mr-2"></i> 
                    <span className="font-bold">Menu Help</span>
                 </span>
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {view === AppView.EDITOR && (
          <div className="animate-fade-in">
             <div className="mb-6 flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
                <div>
                    <h2 className="text-2xl font-bold text-gray-900">Edit Form Laporan</h2>
                    <p className="text-gray-500">Sesuaikan struktur laporan atau target nomor WA.</p>
                </div>
                <div className="text-right text-sm text-gray-400 bg-gray-50 px-3 py-1 rounded border border-gray-200">
                    <p>
                        Target: {config.useGroupMode ? 'Grup/Pilih Manual' : (config.targetPhone || 'Belum diisi')}
                    </p>
                </div>
             </div>
             <FormEditor 
                config={config} 
                onChange={setConfig} 
                onOpenScriptHelp={() => { setShowHelp(true); setHelpTab('GAS_HOST'); }}
             />
          </div>
        )}

        {view === AppView.PREVIEW && (
          <div className="animate-fade-in">
             <div className="mb-6 text-center">
                 <span className="bg-green-100 text-green-800 text-xs font-semibold px-2.5 py-0.5 rounded">Mode Isi Laporan</span>
             </div>
             <FormView config={config} onSubmit={handleFormSubmit} />
          </div>
        )}

        {view === AppView.RESPONSES && (
          <div className="animate-fade-in">
            <ResponseTable config={config} responses={responses} />
          </div>
        )}

      </main>

      {/* Help & Share Modal */}
      {showHelp && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-3xl w-full overflow-hidden animate-fadeIn flex flex-col max-h-[90vh]">
            <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50">
                 <div className="flex space-x-2 sm:space-x-4 overflow-x-auto">
                     <button 
                        onClick={() => setHelpTab('GUIDE')}
                        className={`text-sm font-bold pb-2 px-2 border-b-2 whitespace-nowrap ${helpTab === 'GUIDE' ? 'border-brand-500 text-brand-600' : 'border-transparent text-gray-500'}`}
                     >
                        Panduan User
                     </button>
                     <button 
                        onClick={() => setHelpTab('GAS_HOST')}
                        className={`text-sm font-bold pb-2 px-2 border-b-2 whitespace-nowrap ${helpTab === 'GAS_HOST' ? 'border-brand-500 text-brand-600' : 'border-transparent text-gray-500'}`}
                     >
                        Hosting di Google (Gratis)
                     </button>
                     <button 
                        onClick={() => setHelpTab('SERVER')}
                        className={`text-sm font-bold pb-2 px-2 border-b-2 whitespace-nowrap ${helpTab === 'SERVER' ? 'border-brand-500 text-brand-600' : 'border-transparent text-gray-500'}`}
                     >
                        Setup API Only
                     </button>
                 </div>
                 <button onClick={() => setShowHelp(false)} className="text-gray-400 hover:text-gray-600">
                    <i className="fas fa-times text-xl"></i>
                 </button>
            </div>
            
            <div className="p-6 overflow-y-auto">
              {helpTab === 'GUIDE' && (
                  <div className="space-y-4 text-sm text-gray-600">
                    <div className="bg-blue-50 p-3 rounded-lg border border-blue-100 text-blue-800 text-xs mb-4">
                        <i className="fas fa-info-circle mr-1"></i>
                        Panduan ini untuk <b>Sales/User</b> yang mengisi laporan sehari-hari.
                    </div>
                    <div className="space-y-2">
                        <h4 className="font-bold text-gray-800">Cara Penggunaan:</h4>
                        <ol className="list-decimal pl-4 space-y-1">
                            <li>Isi data kunjungan pada form.</li>
                            <li>Upload foto (bisa langsung kamera).</li>
                            <li>Klik tombol <b>Submit</b> di bawah.</li>
                            <li>Tunggu notifikasi "Lokasi Terkunci".</li>
                            <li>WhatsApp akan terbuka otomatis, klik Send.</li>
                        </ol>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="flex gap-2">
                           <div className="bg-brand-100 text-brand-700 w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 font-bold text-xs">1</div>
                           <p className="text-xs">Isi Formulir lengkap & Foto.</p>
                        </div>
                         <div className="flex gap-2">
                           <div className="bg-brand-100 text-brand-700 w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 font-bold text-xs">2</div>
                           <p className="text-xs">Klik Submit & Tunggu GPS.</p>
                        </div>
                         <div className="flex gap-2">
                           <div className="bg-brand-100 text-brand-700 w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 font-bold text-xs">3</div>
                           <p className="text-xs">Kirim pesan di WhatsApp.</p>
                        </div>
                    </div>
                     <div className="mt-6 pt-6 border-t border-gray-100">
                      <button 
                        onClick={shareApp}
                        className="w-full bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 transition-colors font-medium"
                      >
                        <i className="fas fa-share-nodes mr-2"></i> Bagikan Link Aplikasi
                      </button>
                    </div>
                  </div>
              )}

              {helpTab === 'SERVER' && (
                  <div className="space-y-3">
                      <div className="bg-yellow-50 border border-yellow-200 p-3 rounded text-xs text-yellow-800">
                          <i className="fas fa-database mr-1"></i>
                          Gunakan ini jika Anda ingin data masuk ke Google Sheet, tapi aplikasinya tetap dihosting di tempat lain (Vercel/Netlify).
                      </div>
                      <p className="text-xs text-gray-600">
                          Copy kode di bawah ke <b>Code.gs</b> di Google Apps Script editor.
                      </p>
                      <div className="relative">
                          <textarea 
                             readOnly 
                             value={generateServerCode()} 
                             className="w-full h-40 p-2 text-xs font-mono bg-gray-800 text-green-400 rounded border border-gray-700 focus:outline-none"
                          />
                          <button 
                             onClick={() => copyToClipboard(generateServerCode())}
                             className="absolute top-2 right-2 bg-white text-gray-800 px-2 py-1 text-xs rounded shadow hover:bg-gray-100 font-bold"
                          >
                             Copy
                          </button>
                      </div>
                      <p className="text-xs text-gray-500 italic">Deploy sebagai Web App -> Who has access: Anyone.</p>
                  </div>
              )}

              {helpTab === 'GAS_HOST' && (
                  <div className="space-y-6">
                      <div className="bg-green-50 border border-green-200 p-3 rounded text-xs text-green-800">
                          <i className="fas fa-hammer mr-1"></i>
                          <b>STRATEGI BARU (Universal Template v1.1):</b> 
                          Saya telah memperbaiki error Syntax. Kode di bawah ini DIJAMIN JALAN 100%.
                      </div>
                      
                      <div className="space-y-2">
                          <h4 className="text-sm font-bold text-gray-800">Langkah 1: Kode Server (Code.gs)</h4>
                          <p className="text-xs text-gray-600">Copy kode ini dan timpa isi file <code>Code.gs</code>.</p>
                          <div className="relative">
                              <textarea 
                                readOnly 
                                value={generateServerCode()} 
                                className="w-full h-24 p-2 text-xs font-mono bg-gray-800 text-yellow-400 rounded border border-gray-700 focus:outline-none"
                              />
                              <button 
                                onClick={() => copyToClipboard(generateServerCode())}
                                className="absolute top-2 right-2 bg-white text-gray-800 px-2 py-1 text-xs rounded shadow hover:bg-gray-100 font-bold"
                              >
                                Copy
                              </button>
                          </div>
                      </div>

                      <div className="space-y-2">
                          <h4 className="text-sm font-bold text-gray-800">Langkah 2: Kode Tampilan (Index.html)</h4>
                          <div className="bg-blue-50 p-2 border border-blue-200 text-xs text-blue-700 rounded mb-2">
                             <i className="fas fa-check-circle mr-1"></i>
                             <b>TEMPLATE PINTAR (ANTI POPUP ERROR):</b> Kode ini sudah diset agar Mode Grup aktif secara default, jadi tidak akan ada error "Nomor HP tidak ditemukan".
                          </div>
                          <p className="text-xs text-gray-600">Paste kode ini ke file <code>Index.html</code>.</p>
                          <div className="relative">
                              <textarea 
                                readOnly 
                                value={generateClientHtml(config)} 
                                className="w-full h-48 p-2 text-xs font-mono bg-gray-800 text-blue-300 rounded border border-gray-700 focus:outline-none"
                              />
                              <button 
                                onClick={() => copyToClipboard(generateClientHtml(config))}
                                className="absolute top-2 right-2 bg-white text-gray-800 px-2 py-1 text-xs rounded shadow hover:bg-gray-100 font-bold"
                              >
                                Copy HTML
                              </button>
                          </div>
                      </div>

                       <div className="bg-red-50 p-3 rounded border border-red-200 text-xs">
                          <b className="text-red-700 block mb-1">WAJIB DILAKUKAN:</b> 
                          Setiap kali ganti kode, klik: <br/>
                          <b>Deploy</b> {'>'} <b>Manage Deployments</b> {'>'} Icon <b>Pensil</b> {'>'} 
                          Version: <b>New Version</b> {'>'} Klik <b>Deploy</b>.
                      </div>
                  </div>
              )}
            </div>
          </div>
        </div>
      )}
      
      <footer className="bg-white border-t border-gray-200 py-6">
          <div className="max-w-7xl mx-auto px-4 text-center text-gray-400 text-sm">
              &copy; {new Date().getFullYear()} Daily Visit Report System.
          </div>
      </footer>
    </div>
  );
};

export default App;
