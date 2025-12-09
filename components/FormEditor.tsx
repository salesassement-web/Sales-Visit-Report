import React, { useState } from 'react';
import { FormConfig, FormField, FieldType } from '../types';
import { generateFormStructure } from '../services/geminiService';

interface FormEditorProps {
  config: FormConfig;
  onChange: (newConfig: FormConfig) => void;
  onOpenScriptHelp: () => void; // New prop to open help modal
}

export const FormEditor: React.FC<FormEditorProps> = ({ config, onChange, onOpenScriptHelp }) => {
  const [aiPrompt, setAiPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAiGenerate = async () => {
    if (!aiPrompt.trim()) return;
    setIsGenerating(true);
    setError(null);
    try {
      const generated = await generateFormStructure(aiPrompt, config.targetPhone);
      onChange({
        ...config,
        title: generated.title || config.title,
        description: generated.description || config.description,
        fields: (generated.fields as FormField[]) || config.fields
      });
    } catch (err) {
      setError("Failed to generate form. Please check your API key or try again.");
    } finally {
      setIsGenerating(false);
    }
  };

  const addField = () => {
    const newField: FormField = {
      id: Math.random().toString(36).substr(2, 9),
      label: 'New Question',
      type: FieldType.TEXT,
      required: false,
      options: []
    };
    onChange({ ...config, fields: [...config.fields, newField] });
  };

  const updateField = (id: string, updates: Partial<FormField>) => {
    const newFields = config.fields.map(f => f.id === id ? { ...f, ...updates } : f);
    onChange({ ...config, fields: newFields });
  };

  const removeField = (id: string) => {
    onChange({ ...config, fields: config.fields.filter(f => f.id !== id) });
  };

  return (
    <div className="max-w-4xl mx-auto p-6 bg-white rounded-xl shadow-sm border border-gray-200">
      
      {/* NEW: Deployment Banner */}
      <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg flex justify-between items-center">
        <div>
           <h3 className="font-bold text-blue-800">Siap Deploy?</h3>
           <p className="text-sm text-blue-600">Ambil kode HTML & Server untuk Google Apps Script disini.</p>
        </div>
        <button 
           onClick={onOpenScriptHelp}
           className="bg-blue-600 text-white px-4 py-2 rounded shadow hover:bg-blue-700 text-sm font-medium"
        >
           <i className="fas fa-code mr-2"></i> Ambil Kode HTML & Server
        </button>
      </div>

      {/* AI Generator Section */}
      <div className="mb-8 p-4 bg-gradient-to-r from-indigo-50 to-purple-50 rounded-lg border border-indigo-100">
        <h3 className="text-sm font-bold text-indigo-700 uppercase tracking-wide mb-2">
          <i className="fas fa-magic mr-2"></i>AI Form Generator
        </h3>
        <div className="flex gap-2">
          <input
            type="text"
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            placeholder="e.g. 'Formulir Pendaftaran Lomba Makan Kerupuk' or 'Customer Feedback Survey'"
            className="flex-1 p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
          />
          <button
            onClick={handleAiGenerate}
            disabled={isGenerating}
            className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 disabled:opacity-50 transition-colors"
          >
            {isGenerating ? <i className="fas fa-spinner fa-spin"></i> : 'Generate'}
          </button>
        </div>
        {error && <p className="text-red-500 text-sm mt-2">{error}</p>}
      </div>

      <div className="space-y-6">
        {/* Header Config */}
        <div className="space-y-4 border-b border-gray-100 pb-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Form Title</label>
            <input
              type="text"
              value={config.title}
              onChange={(e) => onChange({ ...config, title: e.target.value })}
              className="w-full text-2xl font-bold border-b-2 border-gray-200 focus:border-brand-500 outline-none py-2 bg-transparent"
              placeholder="Untitled Form"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea
              value={config.description}
              onChange={(e) => onChange({ ...config, description: e.target.value })}
              className="w-full text-gray-600 border-b border-gray-200 focus:border-brand-500 outline-none py-2 resize-none bg-transparent"
              placeholder="Form description..."
              rows={2}
            />
          </div>

          <div className="bg-gray-50 p-4 rounded-lg border border-gray-200 space-y-4">
            <h4 className="font-semibold text-gray-800"><i className="fas fa-plug text-blue-500 mr-2"></i>Integrasi</h4>
            
            {/* Google Apps Script Integration */}
            <div>
              <div className="flex justify-between items-end mb-1">
                 <label className="block text-sm font-medium text-gray-700">
                    Google Apps Script URL (Opsional)
                 </label>
              </div>
              <input
                type="text"
                value={config.googleSheetUrl || ''}
                onChange={(e) => onChange({ ...config, googleSheetUrl: e.target.value })}
                className="w-full p-2 border border-gray-300 rounded-md bg-white text-sm"
                placeholder="https://script.google.com/macros/s/..../exec"
              />
              <p className="text-xs text-gray-500 mt-1">
                Masukkan URL Web App dari Google Script untuk menyimpan data otomatis ke Google Sheet saat submit.
              </p>
            </div>

            <hr className="border-gray-200" />

            {/* WA Settings */}
            <div>
                <h4 className="font-semibold text-gray-800 mb-2"><i className="fab fa-whatsapp text-green-500 mr-2"></i>Pengaturan WhatsApp</h4>
                <div className="flex items-center mb-4">
                   <input
                    type="checkbox"
                    id="groupMode"
                    checked={config.useGroupMode || false}
                    onChange={(e) => onChange({ ...config, useGroupMode: e.target.checked })}
                    className="h-4 w-4 text-brand-600 focus:ring-brand-500 border-gray-300 rounded"
                  />
                  <label htmlFor="groupMode" className="ml-2 block text-sm text-gray-900 font-medium">
                    Kirim ke Grup WhatsApp (Pilih kontak manual)
                  </label>
                </div>

                {!config.useGroupMode && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                       Target WhatsApp Number
                    </label>
                    <input
                      type="text"
                      value={config.targetPhone}
                      onChange={(e) => onChange({ ...config, targetPhone: e.target.value.replace(/\D/g, '') })}
                      className="w-full p-2 border border-gray-300 rounded-md bg-white"
                      placeholder="e.g. 628123456789 (Use country code, no +)"
                    />
                  </div>
                )}
            </div>
            
          </div>
        </div>

        {/* Fields List */}
        <div className="space-y-4">
          {config.fields.map((field, index) => (
            <div key={field.id} className="p-4 border border-gray-200 rounded-lg hover:shadow-md transition-shadow bg-white group">
              <div className="flex justify-between items-start mb-4">
                <div className="flex-1 mr-4 space-y-3">
                  <input
                    type="text"
                    value={field.label}
                    onChange={(e) => updateField(field.id, { label: e.target.value })}
                    className="w-full font-medium border-b border-transparent hover:border-gray-300 focus:border-brand-500 outline-none transition-colors"
                    placeholder="Question Label"
                  />
                  <div className="flex items-center gap-4">
                     <select
                      value={field.type}
                      onChange={(e) => updateField(field.id, { type: e.target.value as FieldType })}
                      className="text-sm border border-gray-300 rounded px-2 py-1 text-gray-600"
                    >
                      <option value={FieldType.TEXT}>Short Text</option>
                      <option value={FieldType.TEXTAREA}>Long Text</option>
                      <option value={FieldType.NUMBER}>Number</option>
                      <option value={FieldType.DATE}>Date</option>
                      <option value={FieldType.DROPDOWN}>Dropdown</option>
                      <option value={FieldType.RADIO}>Radio</option>
                      <option value={FieldType.CHECKBOX}>Checkbox</option>
                      <option value={FieldType.IMAGE}>Photo/Camera</option>
                      <option value={FieldType.PRODUCT_FOCUS_MULTI}>Product Focus (Multi)</option>
                      <option value={FieldType.CALCULATED}>Read-only (Calculated)</option>
                    </select>
                    <label className="flex items-center text-sm text-gray-500 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={field.required}
                        onChange={(e) => updateField(field.id, { required: e.target.checked })}
                        className="mr-2 rounded text-brand-600 focus:ring-brand-500"
                      />
                      Required
                    </label>
                  </div>
                </div>
                <button
                  onClick={() => removeField(field.id)}
                  className="text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <i className="fas fa-trash"></i>
                </button>
              </div>

              {/* Options Editor for Choice Fields and Product Focus */}
              {(field.type === FieldType.DROPDOWN || field.type === FieldType.RADIO || field.type === FieldType.CHECKBOX || field.type === FieldType.PRODUCT_FOCUS_MULTI) && (
                <div className="mt-2 pl-4 border-l-2 border-gray-100">
                  <p className="text-xs text-gray-500 mb-2 font-semibold">
                    {field.type === FieldType.PRODUCT_FOCUS_MULTI ? 'Product List (Items available in dropdown)' : 'Options'} (Satu per baris)
                  </p>
                  <textarea
                    value={field.options?.join('\n')}
                    onChange={(e) => updateField(field.id, { options: e.target.value.split('\n') })}
                    className="w-full text-sm p-2 border border-gray-200 rounded bg-gray-50 font-mono"
                    placeholder="Option 1&#10;Option 2&#10;Option 3"
                    rows={5}
                  />
                  <p className="text-[10px] text-gray-400 mt-1">Tekan Enter untuk menambah opsi baru.</p>
                </div>
              )}
              
               {field.type === FieldType.CALCULATED && (
                 <div className="mt-2 pl-4 border-l-2 border-orange-100">
                    <p className="text-xs text-orange-500 italic">
                       Field ini akan otomatis terisi berdasarkan rumus internal (Total Visit vs EC).
                    </p>
                 </div>
               )}
            </div>
          ))}
        </div>

        <button
          onClick={addField}
          className="w-full py-3 border-2 border-dashed border-gray-300 rounded-lg text-gray-500 hover:border-brand-500 hover:text-brand-600 transition-colors font-medium"
        >
          <i className="fas fa-plus mr-2"></i> Add Question
        </button>
      </div>
    </div>
  );
};