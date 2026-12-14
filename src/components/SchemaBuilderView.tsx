import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Copy, Plus, Trash2 } from 'lucide-react';
import type {
  CustomFieldType,
  CustomSchema,
  CustomSchemaField,
} from '../types/extractor';
import { ScrollReveal, useClickRipple } from './MotionPrimitives';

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
  const { triggerRipple, rippleLayer } = useClickRipple();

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
      fields: prev.fields.map((f) =>
        f.id === fieldId ? { ...f, ...patch } : f
      ),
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
    <div className="ledger-ambient-canvas min-h-full">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-wrap items-start justify-between gap-4"
        >
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Custom Extraction Schemas
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Define structured JSON field templates for W-9 forms, bills of lading, contracts, or industry-specific documents.
            </p>
          </div>

          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.95 }}
            onClick={(e) => {
              triggerRipple(e);
              handleCreateSchema();
            }}
            className="relative overflow-hidden inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-indigo-600 to-cyan-600 hover:from-indigo-500 hover:to-cyan-500 rounded-lg whitespace-nowrap shrink-0"
          >
            {rippleLayer}
            <Plus className="w-4 h-4 relative z-10" />
            <span className="relative z-10">New Schema</span>
          </motion.button>
        </motion.div>

        <ScrollReveal delay={0.04}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Saved Schemas List */}
            <div className="lg:col-span-4 bg-white dark:bg-[#0F1623] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold tracking-wide text-slate-500 dark:text-cyan-400">
                Saved Templates ({schemas.length})
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {schemas.map((schema) => {
                  const selected = activeSchema?.id === schema.id;
                  return (
                    <motion.button
                      key={schema.id}
                      type="button"
                      whileTap={{ scale: 0.985 }}
                      onClick={() => setSelectedId(schema.id)}
                      className={`w-full text-left px-4 py-3 transition-colors ${
                        selected
                          ? 'bg-indigo-50/80 dark:bg-indigo-950/50 text-slate-900 dark:text-white'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {schema.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                        {schema.description}
                      </div>
                      <div className="text-[11px] font-mono text-cyan-700 dark:text-cyan-400 mt-1 tabular-nums">
                        {schema.fields.length} field
                        {schema.fields.length === 1 ? '' : 's'}
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            </div>

            {/* Schema Field Editor */}
            {activeSchema && (
              <div className="lg:col-span-8 space-y-5">
                <div className="bg-white dark:bg-[#0F1623] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex-1 min-w-[240px] space-y-3">
                      <label className="block space-y-1">
                        <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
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
                          className="w-full px-3 py-2 text-sm font-semibold bg-slate-50 dark:bg-[#070B14] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white focus:bg-white dark:focus:bg-[#0B1120] focus:outline-none focus:border-indigo-500"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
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
                          className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#070B14] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-700 dark:text-slate-200 focus:bg-white dark:focus:bg-[#0B1120] focus:outline-none focus:border-indigo-500"
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.95 }}
                        onClick={() => handleDuplicateSchema(activeSchema)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>Duplicate</span>
                      </motion.button>
                      {schemas.length > 1 && (
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.95 }}
                          onClick={() => handleDeleteSchema(activeSchema.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-700 dark:text-rose-400 bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </motion.button>
                      )}
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.95 }}
                        onClick={() => onUseSchemaInExtractor(activeSchema.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-gradient-to-r from-indigo-600 to-cyan-600 hover:from-indigo-500 hover:to-cyan-500 rounded-lg"
                      >
                        <span>Use in Extractor</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </motion.button>
                    </div>
                  </div>

                  {/* Fields Table */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-xs font-semibold tracking-wide text-slate-500 dark:text-cyan-400">
                        Target JSON Fields ({activeSchema.fields.length})
                      </h2>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.95 }}
                        onClick={() => handleAddField(activeSchema.id)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-indigo-700 dark:text-cyan-300 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Field</span>
                      </motion.button>
                    </div>

                    <div className="space-y-2.5">
                      {activeSchema.fields.map((field) => (
                        <div
                          key={field.id}
                          className="p-3 bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
                        >
                          <label className="sm:col-span-3 space-y-1">
                            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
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
                              className="w-full px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-[#070B14] border border-slate-200 dark:border-slate-800 rounded-md text-slate-900 dark:text-cyan-300 focus:outline-none focus:border-indigo-500"
                            />
                          </label>

                          <label className="sm:col-span-3 space-y-1">
                            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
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
                              className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#070B14] border border-slate-200 dark:border-slate-800 rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                            />
                          </label>

                          <label className="sm:col-span-2 space-y-1">
                            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                              Type
                            </span>
                            <select
                              value={field.type}
                              onChange={(e) =>
                                handleUpdateField(activeSchema.id, field.id, {
                                  type: e.target.value as CustomFieldType,
                                })
                              }
                              className="w-full px-2 py-1.5 text-xs bg-white dark:bg-[#070B14] border border-slate-200 dark:border-slate-800 rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                            >
                              {FIELD_TYPES.map((t) => (
                                <option key={t.value} value={t.value}>
                                  {t.label}
                                </option>
                              ))}
                            </select>
                          </label>

                          <label className="sm:col-span-3 space-y-1">
                            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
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
                              className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#070B14] border border-slate-200 dark:border-slate-800 rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                            />
                          </label>

                          <div className="sm:col-span-1 flex items-center justify-end pb-1">
                            <button
                              type="button"
                              onClick={() =>
                                handleDeleteField(activeSchema.id, field.id)
                              }
                              aria-label={`Remove ${field.label}`}
                              className="p-1.5 rounded text-slate-400 hover:text-rose-500 hover:bg-white dark:hover:bg-slate-800"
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
                <div className="bg-white dark:bg-[#0F1623] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2">
                  <h3 className="text-xs font-semibold tracking-wide text-slate-500 dark:text-cyan-400">
                    Strict JSON Schema Preview
                  </h3>
                  <pre className="bg-slate-900 dark:bg-[#060911] border border-slate-800 text-cyan-200 text-xs font-mono p-4 rounded-lg overflow-x-auto leading-relaxed">
                    {jsonShapePreview}
                  </pre>
                </div>
              </div>
            )}
          </div>
        </ScrollReveal>
      </div>
    </div>
  );
};
