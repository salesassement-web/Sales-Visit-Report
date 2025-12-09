import React, { useState } from 'react';
import { FormConfig, FieldType, GeoLocationData } from '../types';

interface FormViewProps {
  config: FormConfig;
  onSubmit: (data: Record<string, any>, location?: GeoLocationData) => Promise<void>;
}

export const FormView: React.FC<FormViewProps> = ({ config, onSubmit }) => {
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [expandedImage, setExpandedImage] = useState<string | null>(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  const handleChange = (fieldId: string, value: any) => {
    setFormData(prev => {
        const newData = { ...prev, [fieldId]: value };

        // --- SPECIFIC CALCULATION LOGIC FOR EC PER VISIT ---
        // If inputs are total_visit or ec_count, recalculate ec_per_visit
        if (fieldId === 'total_visit' || fieldId === 'ec_count') {
            const total = parseFloat(newData['total_visit'] || '0');
            const ec = parseFloat(newData['ec_count'] || '0');
            let ratio = '0%';
            
            if (total > 0) {
                // Calculate percentage with 1 decimal place
                const percent = (ec / total) * 100;
                ratio = percent.toFixed(1) + '%';
            }
            
            // Only update if field exists in config (mostly assumes id 'ec_per_visit' exists)
            newData['ec_per_visit'] = ratio;
        }

        return newData;
    });
  };

  const handleCheckboxChange = (fieldId: string, option: string, checked: boolean) => {
    setFormData(prev => {
      const current = (prev[fieldId] as string[]) || [];
      if (checked) {
        return { ...prev, [fieldId]: [...current, option] };
      } else {
        return { ...prev, [fieldId]: current.filter(item => item !== option) };
      }
    });
  };

  // Helper for Product Focus Multi
  const handleProductFocusChange = (fieldId: string, index: number, key: string, value: string) => {
    setFormData(prev => {
      const current = (prev[fieldId] as any[]) || [{ product: '', oa: '', omset: '' }];
      const updated = [...current];
      updated[index] = { ...updated[index], [key]: value };
      return { ...prev, [fieldId]: updated };
    });
  };

  const addProductFocusRow = (fieldId: string) => {
    setFormData(prev => {
      const current = (prev[fieldId] as any[]) || [{ product: '', oa: '', omset: '' }];
      return { ...prev, [fieldId]: [...current, { product: '', oa: '', omset: '' }] };
    });
  };

  const removeProductFocusRow = (fieldId: string, index: number) => {
     setFormData(prev => {
      const current = (prev[fieldId] as any[]) || [];
      if (current.length <= 1) return prev; // Keep at least one
      return { ...prev, [fieldId]: current.filter((_, i) => i !== index) };
    });
  };


  // Process image: resize and compress to Base64
  const handleImageChange = (fieldId: string, file: File | null) => {
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (readerEvent) => {
      const img = new Image();
      img.onload = () => {
        // Create canvas to resize
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 800;
        const MAX_HEIGHT = 800;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height *= MAX_WIDTH / width;
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width *= MAX_HEIGHT / height;
            height = MAX_HEIGHT;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            // Compress to JPEG 0.7 quality
            const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
            setFormData(prev => ({ ...prev, [fieldId]: dataUrl }));
        }
      };
      if (readerEvent.target?.result) {
        img.src = readerEvent.target.result as string;
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setShowConfirmModal(true);
  };

  const processSubmission = async () => {
    setShowConfirmModal(false);
    setIsSubmitting(true);
    setStatusMessage('Mengambil lokasi GPS...');

    let locationData: GeoLocationData | undefined;

    // Attempt to get location
    try {
        const position = await new Promise<GeolocationPosition>((resolve, reject) => {
            if (!navigator.geolocation) {
                reject(new Error("Geolocation not supported"));
            } else {
                navigator.geolocation.getCurrentPosition(resolve, reject, {
                    enableHighAccuracy: true,
                    timeout: 8000, // Reduced timeout
                    maximumAge: 0
                });
            }
        });

        locationData = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy,
            googleMapsUrl: `https://maps.google.com/?q=${position.coords.latitude},${position.coords.longitude}`
        };
        setStatusMessage('Lokasi terkunci. Mengirim data...');
    } catch (error) {
        console.warn("Could not get location", error);
        setStatusMessage('GPS timeout/error. Melanjutkan tanpa lokasi...');
    }

    // Call Main Submit Handler (Apps Script + Local Storage + WhatsApp)
    await onSubmit(formData, locationData);
    
    setIsSubmitting(false);
    setStatusMessage('');
  };

  return (
    <>
      <div className="max-w-2xl mx-auto bg-white shadow-lg rounded-xl overflow-hidden border-t-8 border-brand-500">
        <div className="p-8 border-b border-gray-100">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">{config.title}</h1>
          <p className="text-gray-600 whitespace-pre-wrap">{config.description}</p>
        </div>

        <form onSubmit={handleFormSubmit} className="p-8 space-y-6">
          {config.fields.map(field => {
            // Filter out empty options for display
            const validOptions = field.options?.filter(opt => opt && opt.trim() !== '') || [];

            return (
              <div key={field.id} className="space-y-2">
                <label className="block text-sm font-medium text-gray-900">
                  {field.label} {field.required && <span className="text-red-500">*</span>}
                </label>

                {field.type === FieldType.TEXT && (
                  <input
                    type="text"
                    required={field.required}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500 focus:border-brand-500 outline-none transition-shadow"
                    placeholder={field.placeholder}
                    onChange={(e) => handleChange(field.id, e.target.value)}
                  />
                )}

                {field.type === FieldType.TEXTAREA && (
                  <textarea
                    required={field.required}
                    rows={3}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500 focus:border-brand-500 outline-none transition-shadow"
                    placeholder={field.placeholder}
                    onChange={(e) => handleChange(field.id, e.target.value)}
                  />
                )}

                {field.type === FieldType.NUMBER && (
                  <input
                    type="number"
                    required={field.required}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500 focus:border-brand-500 outline-none transition-shadow"
                    onChange={(e) => handleChange(field.id, e.target.value)}
                  />
                )}

                {field.type === FieldType.CALCULATED && (
                  <div className="relative">
                    <input
                      type="text"
                      readOnly
                      value={formData[field.id] || ''}
                      placeholder="Auto Calculated"
                      className="w-full pl-10 pr-4 py-2 border border-gray-300 bg-gray-100 text-gray-700 rounded-lg cursor-not-allowed font-semibold text-right"
                    />
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <i className="fas fa-calculator text-gray-400"></i>
                    </div>
                  </div>
                )}

                {field.type === FieldType.DATE && (
                  <input
                    type="date"
                    required={field.required}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500 focus:border-brand-500 outline-none transition-shadow"
                    onChange={(e) => handleChange(field.id, e.target.value)}
                  />
                )}

                {field.type === FieldType.DROPDOWN && (
                  <select
                    required={field.required}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500 focus:border-brand-500 outline-none transition-shadow bg-white"
                    onChange={(e) => handleChange(field.id, e.target.value)}
                    defaultValue=""
                  >
                    <option value="" disabled>Select an option</option>
                    {validOptions.map(opt => (
                      <option key={opt} value={opt}>{opt}</option>
                    ))}
                  </select>
                )}

                {field.type === FieldType.RADIO && (
                  <div className="space-y-2">
                    {validOptions.map(opt => (
                      <label key={opt} className="flex items-center space-x-3 cursor-pointer">
                        <input
                          type="radio"
                          name={field.id}
                          value={opt}
                          required={field.required}
                          className="h-4 w-4 text-brand-600 border-gray-300 focus:ring-brand-500"
                          onChange={(e) => handleChange(field.id, e.target.value)}
                        />
                        <span className="text-gray-700">{opt}</span>
                      </label>
                    ))}
                  </div>
                )}

                {field.type === FieldType.CHECKBOX && (
                  <div className="space-y-2">
                    {validOptions.map(opt => (
                      <label key={opt} className="flex items-center space-x-3 cursor-pointer">
                        <input
                          type="checkbox"
                          value={opt}
                          className="h-4 w-4 rounded text-brand-600 border-gray-300 focus:ring-brand-500"
                          onChange={(e) => handleCheckboxChange(field.id, opt, e.target.checked)}
                        />
                        <span className="text-gray-700">{opt}</span>
                      </label>
                    ))}
                  </div>
                )}

                {field.type === FieldType.IMAGE && (
                    <div className="space-y-2">
                        <input
                            type="file"
                            accept="image/*"
                            capture="environment" // Prefers rear camera on mobile
                            required={field.required}
                            onChange={(e) => handleImageChange(field.id, e.target.files ? e.target.files[0] : null)}
                            className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-brand-50 file:text-brand-700 hover:file:bg-brand-100"
                        />
                        {formData[field.id] && (
                            <div className="mt-2">
                                <p className="text-xs text-green-600 mb-1"><i className="fas fa-check-circle"></i> Foto berhasil diambil (Klik untuk perbesar)</p>
                                <div 
                                    className="relative inline-block group cursor-zoom-in rounded-lg overflow-hidden border border-gray-200 shadow-sm"
                                    onClick={() => setExpandedImage(formData[field.id])}
                                >
                                    <img 
                                        src={formData[field.id]} 
                                        alt="Preview" 
                                        className="h-32 w-auto object-cover" 
                                    />
                                    <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition-all flex items-center justify-center">
                                         <i className="fas fa-search-plus text-white opacity-0 group-hover:opacity-100 text-2xl drop-shadow-md transform scale-50 group-hover:scale-100 transition-all"></i>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {field.type === FieldType.PRODUCT_FOCUS_MULTI && (
                  <div className="space-y-3 bg-gray-50 p-4 rounded-lg border border-gray-200">
                      {(formData[field.id] || [{product: '', oa: '', omset: ''}]).map((row: any, idx: number, arr: any[]) => (
                          <div key={idx} className="flex flex-col gap-2 p-3 bg-white border border-gray-200 rounded shadow-sm relative transition-all">
                              <div className="flex justify-between items-center mb-1">
                                  <span className="text-xs font-bold text-gray-500 uppercase">Product #{idx + 1}</span>
                                  {arr.length > 1 && (
                                      <button 
                                          type="button" 
                                          onClick={() => removeProductFocusRow(field.id, idx)}
                                          className="text-red-500 hover:text-red-700 text-xs"
                                      >
                                          <i className="fas fa-trash"></i> Remove
                                      </button>
                                  )}
                              </div>
                              
                              <select
                                  className="w-full text-sm border-gray-300 rounded focus:ring-brand-500 focus:border-brand-500"
                                  value={row.product}
                                  onChange={(e) => handleProductFocusChange(field.id, idx, 'product', e.target.value)}
                                  required={field.required}
                              >
                                  <option value="">-- Pilih Produk Focus --</option>
                                  {validOptions.map(opt => (
                                      <option key={opt} value={opt}>{opt}</option>
                                  ))}
                              </select>
                              
                              {/* Only show inputs if a product is selected */}
                              {row.product && (
                                  <div className="flex gap-3 mt-2 pt-2 border-t border-gray-100 animate-fadeIn">
                                      <div className="flex-1">
                                          <label className="text-[11px] text-gray-600 block font-semibold mb-1">
                                              OA (Outlet Active)
                                          </label>
                                          <input 
                                              type="number" 
                                              placeholder="Jml OA"
                                              className="w-full text-sm p-2 border border-gray-300 rounded focus:ring-brand-500 focus:border-brand-500"
                                              value={row.oa}
                                              onChange={(e) => handleProductFocusChange(field.id, idx, 'oa', e.target.value)}
                                              required={field.required}
                                          />
                                      </div>
                                      <div className="flex-1">
                                          <label className="text-[11px] text-gray-600 block font-semibold mb-1">
                                              Omset (Rp)
                                          </label>
                                          <input 
                                              type="number" 
                                              placeholder="Nominal"
                                              className="w-full text-sm p-2 border border-gray-300 rounded focus:ring-brand-500 focus:border-brand-500"
                                              value={row.omset}
                                              onChange={(e) => handleProductFocusChange(field.id, idx, 'omset', e.target.value)}
                                              required={field.required}
                                          />
                                      </div>
                                  </div>
                              )}
                          </div>
                      ))}
                      <button
                          type="button"
                          onClick={() => addProductFocusRow(field.id)}
                          className="w-full py-2 bg-indigo-50 text-indigo-600 rounded border border-dashed border-indigo-200 text-sm font-medium hover:bg-indigo-100"
                      >
                          <i className="fas fa-plus-circle mr-1"></i> Tambah Produk Lain
                      </button>
                  </div>
                )}
              </div>
            );
          })}

          <div className="pt-4 space-y-3">
             <p className="text-xs text-gray-400 text-center">
                <i className="fas fa-map-pin mr-1"></i> Lokasi (GPS) akan dicatat otomatis saat tombol ditekan.
            </p>

            {statusMessage && (
                <div className="text-center text-sm font-medium text-brand-700 animate-pulse bg-brand-50 p-2 rounded">
                    <i className="fas fa-spinner fa-spin mr-1"></i> {statusMessage}
                </div>
            )}
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-brand-600 text-white font-bold py-3 px-6 rounded-lg shadow hover:bg-brand-700 focus:ring-4 focus:ring-brand-200 transition-all transform hover:-translate-y-0.5 disabled:opacity-70 disabled:cursor-not-allowed"
            >
              {isSubmitting ? 'Sending Data...' : <span>Submit to WhatsApp & Cloud <i className="fab fa-whatsapp ml-2"></i></span>}
            </button>
          </div>
        </form>
      </div>

      {/* Expanded Image Modal */}
      {expandedImage && (
          <div 
              className="fixed inset-0 z-50 bg-black bg-opacity-90 flex items-center justify-center p-4 cursor-zoom-out animate-fadeIn"
              onClick={() => setExpandedImage(null)}
          >
              <div className="relative w-full h-full flex items-center justify-center">
                  <img 
                      src={expandedImage} 
                      alt="Expanded Preview" 
                      className="max-w-full max-h-full object-contain rounded" 
                  />
                  <button 
                      onClick={() => setExpandedImage(null)}
                      className="absolute top-4 right-4 bg-white/20 hover:bg-white/40 text-white rounded-full w-10 h-10 flex items-center justify-center transition-colors"
                  >
                      <i className="fas fa-times text-xl"></i>
                  </button>
                  <div className="absolute bottom-10 left-0 right-0 text-center text-white/70 text-sm pointer-events-none">
                      Tap anywhere to close
                  </div>
              </div>
          </div>
      )}

      {/* Confirmation Modal */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4 animate-fadeIn">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6 transform transition-all scale-100">
             <div className="text-center mb-6">
                <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-green-100 mb-4">
                    <i className="fas fa-check text-green-600 text-xl"></i>
                </div>
                <h3 className="text-lg font-bold text-gray-900">Konfirmasi Pengiriman</h3>
                <p className="text-sm text-gray-500 mt-2">
                    Pastikan seluruh data kunjungan sudah benar. Laporan akan disimpan dan dikirim ke WhatsApp.
                </p>
             </div>
            <div className="flex justify-center gap-3">
              <button
                onClick={() => setShowConfirmModal(false)}
                className="px-5 py-2.5 text-gray-700 bg-white border border-gray-300 hover:bg-gray-50 rounded-lg text-sm font-medium transition-colors focus:ring-2 focus:ring-offset-2 focus:ring-brand-500"
              >
                Periksa Lagi
              </button>
              <button
                onClick={processSubmission}
                className="px-5 py-2.5 bg-brand-600 text-white rounded-lg text-sm font-medium hover:bg-brand-700 transition-colors shadow-sm focus:ring-2 focus:ring-offset-2 focus:ring-brand-500"
              >
                Ya, Kirim Laporan
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
