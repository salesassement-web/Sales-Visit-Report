import React from 'react';
import { FormConfig, FormResponse, FieldType } from '../types';

interface ResponseTableProps {
  config: FormConfig;
  responses: FormResponse[];
}

export const ResponseTable: React.FC<ResponseTableProps> = ({ config, responses }) => {
  
  const downloadCSV = () => {
    // Headers
    const headers = ['Timestamp', 'Location Link', ...config.fields.map(f => f.label)];
    
    // Rows
    const rows = responses.map(resp => {
      const rowData = [
        new Date(resp.timestamp).toLocaleString(),
        resp.location?.googleMapsUrl || 'No Location',
        ...config.fields.map(f => {
          const val = resp.data[f.id];
          
          if (f.type === FieldType.IMAGE) {
              return val ? '[Image Base64]' : '[No Image]'; 
          }
          
          if (f.type === FieldType.PRODUCT_FOCUS_MULTI) {
              // Convert object array to string representation
              if (Array.isArray(val)) {
                  return val.map((v: any) => `${v.product} (OA:${v.oa}, Rp ${v.omset})`).join(' | ');
              }
              return '';
          }

          return Array.isArray(val) ? val.join('; ') : (val || '');
        })
      ];
      // Escape quotes for CSV
      return rowData.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',');
    });

    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${config.title.replace(/\s+/g, '_')}_responses.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      <div className="flex justify-between items-center bg-white p-4 rounded-lg shadow-sm border border-gray-200">
        <div>
           <h2 className="text-xl font-bold text-gray-800">Responses</h2>
           <p className="text-sm text-gray-500">{responses.length} submission(s)</p>
        </div>
        <button
          onClick={downloadCSV}
          disabled={responses.length === 0}
          className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          <i className="fas fa-file-csv mr-2"></i> Download CSV
        </button>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Timestamp
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Location (GPS)
                </th>
                {config.fields.map(field => (
                  <th key={field.id} className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    {field.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {responses.length === 0 ? (
                <tr>
                  <td colSpan={config.fields.length + 2} className="px-6 py-12 text-center text-gray-500 italic">
                    No responses yet.
                  </td>
                </tr>
              ) : (
                responses.map(resp => (
                  <tr key={resp.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {new Date(resp.timestamp).toLocaleString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-blue-600">
                        {resp.location ? (
                            <a href={resp.location.googleMapsUrl} target="_blank" rel="noreferrer" className="hover:underline">
                                <i className="fas fa-map-marker-alt mr-1"></i> Open Map
                            </a>
                        ) : (
                            <span className="text-gray-400">No Data</span>
                        )}
                    </td>
                    {config.fields.map(field => {
                        const val = resp.data[field.id];
                        
                        if (field.type === FieldType.IMAGE) {
                            return (
                                <td key={field.id} className="px-6 py-4 whitespace-nowrap">
                                    {val ? (
                                        <div className="relative group cursor-pointer">
                                             <img src={val as string} className="h-10 w-10 object-cover rounded border border-gray-300 group-hover:scale-150 transition-transform origin-left absolute z-10 bg-white" alt="Evidence" />
                                             <div className="h-10 w-10"></div>{/* Spacer */}
                                        </div>
                                    ) : '-'}
                                </td>
                            )
                        }

                        if (field.type === FieldType.PRODUCT_FOCUS_MULTI) {
                            return (
                                <td key={field.id} className="px-6 py-4 text-sm text-gray-900">
                                    {Array.isArray(val) ? (
                                        <div className="flex flex-col gap-1">
                                            {val.map((v:any, idx:number) => (
                                                <div key={idx} className="text-xs bg-gray-100 rounded px-2 py-1">
                                                    <b>{v.product}</b>: OA {v.oa} / Rp {v.omset}
                                                </div>
                                            ))}
                                        </div>
                                    ) : '-'}
                                </td>
                            )
                        }

                        if (field.type === FieldType.CALCULATED) {
                            return (
                                <td key={field.id} className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-indigo-600">
                                  {val || '0%'}
                                </td>
                            )
                        }

                        const display = Array.isArray(val) ? val.join(', ') : val;
                        return (
                            <td key={field.id} className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                              {display || '-'}
                            </td>
                        )
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};