import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Copy,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  CustomFieldType,
  CustomSchema,
  CustomSchemaField,
} from '../types/extractor';

interface SchemaBuilderViewProps {
  schemas: CustomSchema[];
  onSaveSchemas: (next: CustomSchema[]) => void;
  onUseSchemaInExtractor: (schemaId: string) => void;
}

const FIELD_TYPES: Array<{ value: CustomFieldType; label: string }> = [
  { value: 'text', label: 'Text' },
  { value: 'number', label: 'Number' },
  { value: 'currency', label: 'Currency' },
  { value: 'date', label: 'Date' },
  { value: 'boolean', label: 'Boolean' },
  { value: 'list', label: 'String List' },
];

function slugifyKey(input: string): string {
  return input
    .trim()
    .replace(/[^a-zA-Z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export const SchemaBuilderView: React.FC<SchemaBuilderViewProps> = ({
  schemas,
  onSaveSchemas,
  onUseSchemaInExtractor,
}) => {
  const [selectedId, setSelectedId] = useState<string>(
    () => schemas[0]?.id ?? ''
  );

  const activeSchema = useMemo(
    () => schemas.find((s) => s.id === selectedId) ?? schemas[0] ?? null,
    [schemas, selectedId]
  );

  const updateSchema = (
    schemaId: string,
    updater: (prev: CustomSchema) => CustomSchema
  ) => {
    onSaveSchemas(
      schemas.map((s) =>
        s.id === schemaId
          ? { ...updater(s), updatedAt: new Date().toISOString() }
          : s
      )
    );
  };

  const handleCreateSchema = () => {
    const newId = `schema-${Date.now()}`;
    const created: CustomSchema = {
      id: newId,
      name: 'New Custom Schema',
      description: 'Describe the document class and fields to capture.',
      updatedAt: new Date().toISOString(),
      fields: [
        {
          id: `fld-${Date.now()}`,
          key: 'referenceNumber',
          label: 'Reference Number',
          type: 'text',
          description: 'Primary document or form identifier',
          required: true,
        },
      ],
    };
    onSaveSchemas([created, ...schemas]);
    setSelectedId(newId);
  };

  const handleDuplicateSchema = (schema: CustomSchema) => {
    const copyId = `schema-${Date.now()}`;
    const copy: CustomSchema = {
      ...schema,
      id: copyId,
      name: `${schema.name} (Copy)`,
      updatedAt: new Date().toISOString(),
      fields: schema.fields.map((f, i) => ({
        ...f,
        id: `fld-${Date.now()}-${i}`,
      })),
    };
    onSaveSchemas([copy, ...schemas]);
    setSelectedId(copyId);
  };

  const handleDeleteSchema = (schemaId: string) => {
    if (schemas.length <= 1) return;
    const remaining = schemas.filter((s) => s.id !== schemaId);
    onSaveSchemas(remaining);
    if (selectedId === schemaId) {
      setSelectedId(remaining[0]?.id ?? '');
    }
  };

  const handleAddField = (schemaId: string) => {
    const newField: CustomSchemaField = {
      id: `fld-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      key: `customField${(activeSchema?.fields.length ?? 0) + 1}`,
      label: 'Custom Field',
      type: 'text',
      description: '',
      required: false,
    };
    updateSchema(schemaId, (prev) => ({
      ...prev,
      fields: [...prev.fields, newField],
    }));
  };

  const handleUpdateField = (
    schemaId: string,
    fieldId: string,
    patch: Partial<CustomSchemaField>
  ) => {
    updateSchema(schemaId, (prev) => ({
      ...prev,
      fields: prev.fields.map((f) => (f.id === fieldId ? { ...f, ...patch } : f)),
    }));
  };

  const handleDeleteField = (schemaId: string, fieldId: string) => {
    updateSchema(schemaId, (prev) => ({
      ...prev,
      fields: prev.fields.filter((f) => f.id !== fieldId),
    }));
  };

  const jsonShapePreview = useMemo(() => {
    if (!activeSchema) return '{}';
    const obj: Record<string, string> = {};
    for (const f of activeSchema.fields) {
      if (!f.key) continue;
      obj[f.key] =
        f.type === 'number' || f.type === 'currency'
          ? 'number | null'
          : f.type === 'boolean'
            ? 'boolean | null'
            : f.type === 'list'
              ? 'string[]'
              : 'string | null';
    }
    return JSON.stringify({ customFields: obj }, null, 2);
  }, [activeSchema]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Custom Extraction Schemas
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Define structured JSON field templates for W-9 forms, bills of lading, contracts, or industry-specific documents.
          </p>
        </div>

        <button
          type="button"
          onClick={handleCreateSchema}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>New Schema</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Saved Schemas List */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Saved Templates ({schemas.length})
          </div>
          <div className="divide-y divide-slate-100">
            {schemas.map((schema) => {
              const selected = activeSchema?.id === schema.id;
              return (
                <button
                  key={schema.id}
                  type="button"
                  onClick={() => setSelectedId(schema.id)}
                  className={`w-full text-left px-4 py-3 transition-colors ${
                    selected
                      ? 'bg-blue-50/70 text-slate-900'
                      : 'hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <div className="text-sm font-semibold text-slate-900">
                    {schema.name}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                    {schema.description}
                  </div>
                  <div className="text-[11px] font-mono text-slate-400 mt-1 tabular-nums">
                    {schema.fields.length} field{schema.fields.length === 1 ? '' : 's'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Schema Field Editor */}
        {activeSchema && (
          <div className="lg:col-span-8 space-y-5">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
                <div className="flex-1 min-w-[240px] space-y-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-slate-600">
                      Schema Name
                    </span>
                    <input
                      type="text"
                      value={activeSchema.name}
                      onChange={(e) =>
                        updateSchema(activeSchema.id, (prev) => ({
                          ...prev,
                          name: e.target.value,
                        }))
                      }
                      className="w-full px-3 py-2 text-sm font-semibold bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:border-blue-600"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-slate-600">
                      Description / Prompt Guidance
                    </span>
                    <input
                      type="text"
                      value={activeSchema.description}
                      onChange={(e) =>
                        updateSchema(activeSchema.id, (prev) => ({
                          ...prev,
                          description: e.target.value,
                        }))
                      }
                      className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:bg-white focus:outline-none focus:border-blue-600"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleDuplicateSchema(activeSchema)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Duplicate</span>
                  </button>
                  {schemas.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleDeleteSchema(activeSchema.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 bg-white border border-slate-200 rounded-lg hover:bg-red-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onUseSchemaInExtractor(activeSchema.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800"
                  >
                    <span>Use in Extractor</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Fields Table */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Target JSON Fields ({activeSchema.fields.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => handleAddField(activeSchema.id)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 px-2.5 py-1 rounded-md border border-slate-200 hover:bg-slate-50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Field</span>
                  </button>
                </div>

                <div className="space-y-2.5">
                  {activeSchema.fields.map((field) => (
                    <div
                      key={field.id}
                      className="p-3 bg-slate-50 border border-slate-200 rounded-lg grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
                    >
                      <label className="sm:col-span-3 space-y-1">
                        <span className="text-[11px] font-medium text-slate-500">
                          JSON Key
                        </span>
                        <input
                          type="text"
                          value={field.key}
                          onChange={(e) =>
                            handleUpdateField(activeSchema.id, field.id, {
                              key: slugifyKey(e.target.value),
                            })
                          }
                          className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-600"
                        />
                      </label>

                      <label className="sm:col-span-3 space-y-1">
                        <span className="text-[11px] font-medium text-slate-500">
                          Display Label
                        </span>
                        <input
                          type="text"
                          value={field.label}
                          onChange={(e) =>
                            handleUpdateField(activeSchema.id, field.id, {
                              label: e.target.value,
                            })
                          }
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-600"
                        />
                      </label>

                      <label className="sm:col-span-2 space-y-1">
                        <span className="text-[11px] font-medium text-slate-500">
                          Type
                        </span>
                        <select
                          value={field.type}
                          onChange={(e) =>
                            handleUpdateField(activeSchema.id, field.id, {
                              type: e.target.value as CustomFieldType,
                            })
                          }
                          className="w-full px-2 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-600"
                        >
                          {FIELD_TYPES.map((t) => (
                            <option key={t.value} value={t.value}>
                              {t.label}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="sm:col-span-3 space-y-1">
                        <span className="text-[11px] font-medium text-slate-500">
                          Extraction Hint
                        </span>
                        <input
                          type="text"
                          value={field.description}
                          placeholder="Where to look..."
                          onChange={(e) =>
                            handleUpdateField(activeSchema.id, field.id, {
                              description: e.target.value,
                            })
                          }
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-600"
                        />
                      </label>

                      <div className="sm:col-span-1 flex items-center justify-end pb-1">
                        <button
                          type="button"
                          onClick={() =>
                            handleDeleteField(activeSchema.id, field.id)
                          }
                          aria-label={`Remove ${field.label}`}
                          className="p-1.5 rounded text-slate-400 hover:text-red-600 hover:bg-white"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Output Shape Preview */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Strict JSON Schema Preview
              </h3>
              <pre className="bg-slate-900 text-slate-100 text-xs font-mono p-4 rounded-lg overflow-x-auto leading-relaxed">
                {jsonShapePreview}
              </pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
