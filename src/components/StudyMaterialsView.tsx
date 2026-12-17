import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  BookOpen,
  Lock,
  MessageSquare,
  Share2,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { api } from '../lib/firebase.ts';
import type {
  DocumentChunkItem,
  SubjectWithConcepts,
  UploadedDocumentItem,
} from '../types/eduverse.ts';

export function StudyMaterialsView() {
  const navigate = useNavigate();
  const [docs, setDocs] = useState<UploadedDocumentItem[]>([]);
  const [subjects, setSubjects] = useState<SubjectWithConcepts[]>([]);
  const [loading, setLoading] = useState(true);

  // Upload state
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [subjectTag, setSubjectTag] = useState('BCS304 Data Structures');
  const [conceptId, setConceptId] = useState('');
  const [sharedWithTeacher, setSharedWithTeacher] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Active document inspection + AI Study Assistant + Question Generator
  const [selectedDoc, setSelectedDoc] = useState<UploadedDocumentItem | null>(null);
  const [chunks, setChunks] = useState<DocumentChunkItem[]>([]);
  const [loadingChunks, setLoadingChunks] = useState(false);

  const [assistantMode, setAssistantMode] = useState<'strict' | 'explanation'>('strict');
  const [assistantQuery, setAssistantQuery] = useState('');
  const [asking, setAsking] = useState(false);
  const [assistantReply, setAssistantReply] = useState<{
    answer: string;
    citedPages: number[];
    groundedInDocument: boolean;
  } | null>(null);

  const [genTopic, setGenTopic] = useState('');
  const [genFormats, setGenFormats] = useState<string[]>(['mcq', 'theory_5m', 'coding']);
  const [generatingQs, setGeneratingQs] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  const loadMaterials = async () => {
    setLoading(true);
    try {
      const [matRes, subRes] = await Promise.all([
        api.get<{ documents: UploadedDocumentItem[] }>('/materials'),
        api.get<{ subjects: SubjectWithConcepts[] }>('/subjects'),
      ]);
      setDocs(matRes.data.documents);
      setSubjects(subRes.data.subjects);
      if (matRes.data.documents[0] && !selectedDoc) {
        inspectDocument(matRes.data.documents[0].id);
      }
    } catch (err) {
      console.error('Failed to load study materials:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMaterials();
  }, []);

  const inspectDocument = async (docId: string) => {
    setLoadingChunks(true);
    setAssistantReply(null);
    try {
      const res = await api.get<{ document: UploadedDocumentItem; chunks: DocumentChunkItem[] }>(
        `/materials/${docId}`,
      );
      setSelectedDoc(res.data.document);
      setChunks(res.data.chunks);
    } catch (err) {
      console.error('Inspect document failed:', err);
    } finally {
      setLoadingChunks(false);
    }
  };

  const handleUpload = async (e: FormEvent) => {
    e.preventDefault();
    if (!file) {
      setUploadError('Please select a PDF file.');
      return;
    }
    setUploading(true);
    setUploadError(null);
    setBanner(null);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('title', title.trim() || file.name.replace(/\.pdf$/i, ''));
      formData.append('subjectTag', subjectTag);
      if (conceptId) formData.append('conceptId', conceptId);
      formData.append('sharedWithTeacher', String(sharedWithTeacher));

      const res = await api.post<{ document: UploadedDocumentItem }>('/materials/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setFile(null);
      setTitle('');
      setBanner(
        `Indexed "${res.data.document.title}" (${res.data.document.chunkCount} chunks across ${res.data.document.pageCount} page(s), ${res.data.document.embeddingDimensions}-dim vectors).`,
      );
      await loadMaterials();
      await inspectDocument(res.data.document.id);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'PDF upload failed.';
      setUploadError(msg);
    } finally {
      setUploading(false);
    }
  };

  const handleToggleShare = async (doc: UploadedDocumentItem) => {
    try {
      const res = await api.patch<{ document: UploadedDocumentItem }>(`/materials/${doc.id}/share`, {
        sharedWithTeacher: !doc.sharedWithTeacher,
      });
      setDocs((prev) => prev.map((d) => (d.id === doc.id ? res.data.document : d)));
      if (selectedDoc?.id === doc.id) setSelectedDoc(res.data.document);
    } catch {
      setBanner('Failed to update teacher sharing permission.');
    }
  };

  const handleDeleteDoc = async (docId: string) => {
    try {
      await api.delete(`/materials/${docId}`);
      setDocs((prev) => prev.filter((d) => d.id !== docId));
      if (selectedDoc?.id === docId) {
        setSelectedDoc(null);
        setChunks([]);
      }
    } catch {
      setBanner('Failed to delete document.');
    }
  };

  const handleAskAssistant = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedDoc || !assistantQuery.trim()) return;
    setAsking(true);
    try {
      const res = await api.post<{
        answer: string;
        citedPages: number[];
        groundedInDocument: boolean;
      }>(`/materials/${selectedDoc.id}/ask`, {
        question: assistantQuery.trim(),
        mode: assistantMode,
      });
      setAssistantReply(res.data);
    } catch {
      setBanner('Unable to answer study question right now.');
    } finally {
      setAsking(false);
    }
  };

  const handleGenerateQuestions = async () => {
    if (!selectedDoc || genFormats.length === 0) return;
    setGeneratingQs(true);
    setBanner(null);
    try {
      await api.post('/assessments/generate', {
        documentId: selectedDoc.id,
        conceptId: selectedDoc.conceptId,
        topicQuery: genTopic.trim() || selectedDoc.title,
        formats: genFormats,
        dimension: genFormats.includes('coding')
          ? 'practical'
          : genFormats.some((f) => f.startsWith('theory'))
            ? 'theoretical'
            : 'conceptual',
        count: genFormats.length,
      });
      navigate('/assessments');
    } catch {
      setBanner('Could not generate assessment questions from this PDF.');
    } finally {
      setGeneratingQs(false);
    }
  };

  const allConcepts = subjects.flatMap((s) =>
    s.concepts.map((c) => ({ id: c.id, label: `${s.code} · ${c.conceptName}` })),
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="animate-win-popup">
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
          My Study Materials (PDF RAG Engine)
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
          Upload VTU lecture notes or textbooks privately, query page-cited explanations, and
          generate MCQ, 5/8-mark theory, and practical coding assessments.
        </p>
      </div>

      {banner && (
        <div className="animate-win-popup p-4 rounded-2xl bg-emerald-500/12 border border-emerald-500/35 text-xs sm:text-sm text-emerald-900 dark:text-emerald-200 font-medium">
          {banner}
        </div>
      )}

      {/* Upload & Private Library Grid */}
      <section className="grid lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleUpload}
          className="lg:col-span-5 animate-win-popup win-stagger-1 liquid-glass rounded-3xl p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Upload className="w-5 h-5 text-blue-600 dark:text-sky-400" />
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Upload Study PDF (Max 15MB)
            </h2>
          </div>

          {uploadError && (
            <div className="p-3 rounded-2xl bg-red-500/12 border border-red-500/35 text-xs text-red-700 dark:text-red-300 font-medium">
              {uploadError}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              PDF File
            </label>
            <input
              type="file"
              accept="application/pdf,.pdf"
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null;
                setFile(f);
                if (f && !title) setTitle(f.name.replace(/\.pdf$/i, ''));
              }}
              className="w-full text-xs text-slate-600 dark:text-slate-300 file:mr-3 file:py-2 file:px-3.5 file:rounded-xl file:border-0 file:bg-sky-500/15 file:text-blue-700 dark:file:text-sky-300 file:font-bold cursor-pointer"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Document Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. VTU BCS304 Module 2 Stacks & Trees Notes"
              className="w-full px-3.5 py-2 rounded-2xl liquid-input text-xs"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Subject Tag
              </label>
              <input
                type="text"
                value={subjectTag}
                onChange={(e) => setSubjectTag(e.target.value)}
                className="w-full px-3.5 py-2 rounded-2xl liquid-input text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Link VTU Concept (Optional)
              </label>
              <select
                value={conceptId}
                onChange={(e) => setConceptId(e.target.value)}
                className="w-full px-3 py-2 rounded-2xl liquid-input text-xs"
              >
                <option value="">General Study Material</option>
                {allConcepts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={sharedWithTeacher}
              onChange={(e) => setSharedWithTeacher(e.target.checked)}
              className="rounded border-slate-300 dark:border-slate-600"
            />
            <span>Share this document with my enrolled VTU instructor (optional)</span>
          </label>

          <button
            type="submit"
            disabled={uploading || !file}
            className="tactile-btn fluent-reveal w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-[0_8px_22px_rgba(37,99,235,0.36)] disabled:opacity-50 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>{uploading ? 'Extracting & Embedding (768-d)...' : 'Upload & Index PDF'}</span>
          </button>
        </form>

        {/* Private Documents List */}
        <div className="lg:col-span-7 animate-win-popup win-stagger-2 liquid-glass rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Your Indexed Library ({docs.length})
            </h2>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <Lock className="w-3.5 h-3.5" />
              <span>Student-Isolated pgvector (768-d)</span>
            </span>
          </div>

          {loading ? (
            <div className="h-44 animate-pulse liquid-glass-subtle rounded-2xl" />
          ) : docs.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-10 text-center">
              No PDFs uploaded yet. Upload your VTU module notes or textbook chapters on the left to
              unlock grounded quizzes, theory grading, and page-cited Q&amp;A.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {docs.map((doc) => {
                const active = selectedDoc?.id === doc.id;
                return (
                  <div
                    key={doc.id}
                    className={`fluent-reveal p-3.5 rounded-2xl border transition-all ${
                      active
                        ? 'bg-sky-500/14 border-sky-400/50 shadow-[0_0_18px_rgba(56,189,248,0.18)]'
                        : 'liquid-glass-subtle'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => inspectDocument(doc.id)}
                        className="text-left min-w-0 flex-1 cursor-pointer"
                      >
                        <p className="font-bold text-sm text-slate-900 dark:text-white truncate">
                          {doc.title}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {doc.pageCount} page(s) · {doc.chunkCount} chunks ·{' '}
                          {doc.extractionMethod.replace('_', ' ').toUpperCase()} ·{' '}
                          {doc.embeddingDimensions}-d
                        </p>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleShare(doc)}
                          className={`px-2 py-1 rounded-xl text-[10px] font-bold border cursor-pointer ${
                            doc.sharedWithTeacher
                              ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-700 dark:text-emerald-300'
                              : 'liquid-glass-subtle text-slate-600 dark:text-slate-300'
                          }`}
                          title="Toggle Instructor Access"
                        >
                          <Share2 className="w-3 h-3 inline mr-1" />
                          {doc.sharedWithTeacher ? 'Shared' : 'Private'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteDoc(doc.id)}
                          className="p-1.5 rounded-xl text-slate-400 hover:text-red-500 hover:bg-red-500/10 cursor-pointer"
                          title="Delete document"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {doc.extractionWarning && (
                      <div className="mt-2 p-2 rounded-xl bg-amber-500/12 border border-amber-500/35 text-[11px] text-amber-900 dark:text-amber-200 flex items-start gap-1.5">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>{doc.extractionWarning}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Active Document: Question Generator + Strict/Explanation AI Assistant + Page Excerpts */}
      {selectedDoc && (
        <section className="grid lg:grid-cols-12 gap-6">
          {/* Left: Adaptive Assessment Generator + AI Study Assistant */}
          <div className="lg:col-span-7 space-y-6">
            <div className="animate-win-popup win-stagger-1 liquid-glass rounded-3xl p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Generate Grounded Assessments from &ldquo;{selectedDoc.title}&rdquo;
                </h2>
              </div>

              <div className="space-y-3">
                <input
                  type="text"
                  value={genTopic}
                  onChange={(e) => setGenTopic(e.target.value)}
                  placeholder="Optional focus topic inside PDF (e.g. Stack Overflow, BST Traversal, Dynamic Programming)"
                  className="w-full px-3.5 py-2.5 rounded-2xl liquid-input text-xs"
                />

                <div className="flex flex-wrap gap-2">
                  {[
                    { id: 'mcq', label: 'MCQ' },
                    { id: 'fill_blank', label: 'Fill in Blank' },
                    { id: 'true_false', label: 'True / False' },
                    { id: 'short_answer', label: '2-Mark Short' },
                    { id: 'theory_5m', label: '5-Mark Theory' },
                    { id: 'theory_8m', label: '8-Mark Theory' },
                    { id: 'coding', label: 'C / Python Coding' },
                  ].map((fmt) => {
                    const checked = genFormats.includes(fmt.id);
                    return (
                      <button
                        key={fmt.id}
                        type="button"
                        onClick={() =>
                          setGenFormats((prev) =>
                            prev.includes(fmt.id)
                              ? prev.filter((x) => x !== fmt.id)
                              : [...prev, fmt.id],
                          )
                        }
                        className={`fluent-reveal px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition-all ${
                          checked
                            ? 'bg-indigo-600 text-white border-indigo-500 shadow-[0_0_16px_rgba(99,102,241,0.38)]'
                            : 'liquid-glass-subtle text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {fmt.label}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  disabled={generatingQs || genFormats.length === 0}
                  onClick={handleGenerateQuestions}
                  className="tactile-btn fluent-reveal inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-[0_8px_22px_rgba(5,150,105,0.34)] disabled:opacity-50 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>
                    {generatingQs
                      ? 'Generating Grounded Questions...'
                      : `Generate ${genFormats.length} Assessment Item(s) & Open Runner`}
                  </span>
                </button>
              </div>
            </div>

            {/* PDF AI Study Assistant */}
            <div className="animate-win-popup win-stagger-2 liquid-glass rounded-3xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-5 h-5 text-blue-600 dark:text-sky-400" />
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    PDF AI Study Assistant
                  </h2>
                </div>

                <div className="inline-flex rounded-xl liquid-glass-subtle p-1 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setAssistantMode('strict')}
                    className={`px-3 py-1 rounded-lg cursor-pointer transition-all ${
                      assistantMode === 'strict'
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Strict Document Mode
                  </button>
                  <button
                    type="button"
                    onClick={() => setAssistantMode('explanation')}
                    className={`px-3 py-1 rounded-lg cursor-pointer transition-all ${
                      assistantMode === 'explanation'
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Explanation Mode
                  </button>
                </div>
              </div>

              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {assistantMode === 'strict'
                  ? 'Strict Mode answers solely from retrieved PDF chunks with exact page numbers. Assistant chat never inflates mastery scores.'
                  : 'Explanation Mode anchors in PDF page citations and adds intuitive engineering examples. Assistant chat never inflates mastery scores.'}
              </p>

              <form onSubmit={handleAskAssistant} className="flex gap-2">
                <input
                  type="text"
                  value={assistantQuery}
                  onChange={(e) => setAssistantQuery(e.target.value)}
                  placeholder="Ask about a theorem, algorithm, or derivation in this PDF..."
                  className="flex-1 px-3.5 py-2.5 rounded-2xl liquid-input text-xs"
                />
                <button
                  type="submit"
                  disabled={asking}
                  className="tactile-btn fluent-reveal px-4 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-[0_8px_18px_rgba(37,99,235,0.34)] cursor-pointer shrink-0"
                >
                  {asking ? 'Searching...' : 'Ask'}
                </button>
              </form>

              {assistantReply && (
                <div className="p-4 rounded-2xl liquid-glass-subtle space-y-2 text-xs">
                  <p className="text-slate-800 dark:text-slate-200 whitespace-pre-line leading-relaxed">
                    {assistantReply.answer}
                  </p>
                  <p className="font-mono font-semibold text-blue-700 dark:text-sky-400">
                    Cited Pages:{' '}
                    {assistantReply.citedPages.length > 0
                      ? assistantReply.citedPages.map((p) => `p.${p}`).join(', ')
                      : 'None matched'}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Right: Indexed Page Excerpts */}
          <div className="lg:col-span-5 animate-win-popup win-stagger-3 liquid-glass rounded-3xl p-6 space-y-3">
            <div className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-slate-700 dark:text-sky-300" />
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Indexed Page Chunks
              </h2>
            </div>
            {loadingChunks ? (
              <div className="h-64 animate-pulse liquid-glass-subtle rounded-2xl" />
            ) : (
              <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
                {chunks.map((ch) => (
                  <div
                    key={ch.id}
                    className="fluent-reveal p-3.5 rounded-2xl liquid-glass-subtle text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between text-[11px] font-bold text-blue-700 dark:text-sky-400">
                      <span>Page {ch.pageNumber}</span>
                      <span className="font-mono text-slate-400 dark:text-slate-500">
                        Chunk #{ch.chunkIndex + 1}
                      </span>
                    </div>
                    <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                      {ch.content}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
