import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Search,
  Download,
  Star,
  User,
  Plus,
  Printer,
  Trash2,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  FileText,
  FlaskConical,
  ClipboardList,
  LayoutGrid,
  List,
  X,
} from 'lucide-react';
import { useReactToPrint } from 'react-to-print';
import { Link } from 'react-router-dom';
import { Button } from '../primitives/Button';
import { Card, Badge, ConfirmDialog, SkeletonCardGrid, useToast } from '../primitives';
import { Modal } from '../primitives/Modal';
import { Input } from '../primitives/Input';
import {
  useResources,
  useSubjects,
  useCreateResource,
  useRateResource,
  useDeleteResource,
} from '../../hooks/useApi';
import { useAppStore } from '../../stores/appStore';
import { DEFAULT_SUBJECTS, SOUTH_AFRICAN_LANGUAGES } from '../../lib/constants';
import type { Resource } from '../../types';

const grades = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const PAGE_SIZE = 9;

const resourceTypes = [
  { value: 'lesson_plan', label: 'Lesson Plan' },
  { value: 'worksheet', label: 'Worksheet' },
  { value: 'past_paper', label: 'Past Paper' },
  { value: 'lab_guide', label: 'Lab Guide' },
  { value: 'other', label: 'Other' },
] as const;

const languages = SOUTH_AFRICAN_LANGUAGES;

function isSafeHttpUrl(url?: string | null): url is string {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function getTypeVisual(type: string) {
  switch (type) {
    case 'past_paper':
      return { icon: FileText, tint: 'bg-secondary/10 text-secondary' };
    case 'lab_guide':
      return { icon: FlaskConical, tint: 'bg-purple-100 text-purple-900' };
    case 'worksheet':
      return { icon: ClipboardList, tint: 'bg-amber-100 text-amber-900' };
    default:
      return { icon: BookOpen, tint: 'bg-blue-100 text-blue-900' };
  }
}

export function Resources() {
  const user = useAppStore((s) => s.user);
  const school = useAppStore((s) => s.school);
  const { showToast } = useToast();

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');
  const [selectedGrade, setSelectedGrade] = useState<number | ''>('');
  const [selectedType, setSelectedType] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [page, setPage] = useState(1);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [activeResource, setActiveResource] = useState<Resource | null>(null);
  const [confirmDeleteResource, setConfirmDeleteResource] = useState<Resource | null>(null);
  const [formError, setFormError] = useState('');

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [subject, setSubject] = useState('Mathematics');
  const [grade, setGrade] = useState(10);
  const [type, setType] = useState<'lesson_plan' | 'worksheet' | 'past_paper' | 'lab_guide' | 'other'>('lesson_plan');
  const [language, setLanguage] = useState('English');
  const [content, setContent] = useState('');
  const [fileUrl, setFileUrl] = useState('');

  const printRef = useRef<HTMLDivElement>(null);
  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: activeResource?.title || 'Kganya Resource',
  });

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim().toLowerCase());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const { data: resources, isLoading, error: loadError } = useResources({
    subject: selectedSubject || undefined,
    grade: selectedGrade || undefined,
    type: selectedType || undefined,
  });

  const { data: subjects } = useSubjects();
  const createResource = useCreateResource();
  const rateResource = useRateResource();
  const deleteResource = useDeleteResource();

  const subjectOptions = Array.from(new Set([...(subjects ?? []), ...DEFAULT_SUBJECTS])).sort(
    (a, b) => a.localeCompare(b),
  );

  const activeFilterCount =
    (searchInput.trim() ? 1 : 0) +
    (selectedSubject ? 1 : 0) +
    (selectedGrade ? 1 : 0) +
    (selectedType ? 1 : 0);

  const clearFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setSelectedSubject('');
    setSelectedGrade('');
    setSelectedType('');
    setPage(1);
  };

  const filteredResources = (resources ?? []).filter((r) => {
    if (!debouncedSearch) return true;
    return (
      r.title.toLowerCase().includes(debouncedSearch) ||
      (r.description ?? '').toLowerCase().includes(debouncedSearch) ||
      r.subject.toLowerCase().includes(debouncedSearch)
    );
  });

  const totalPages = Math.max(1, Math.ceil(filteredResources.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pagedResources = filteredResources.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  const resetCreateForm = () => {
    setTitle('');
    setDescription('');
    setSubject('Mathematics');
    setGrade(10);
    setType('lesson_plan');
    setLanguage('English');
    setContent('');
    setFileUrl('');
    setFormError('');
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!title.trim() || !content.trim()) {
      setFormError('Title and lesson content are required.');
      return;
    }

    if (fileUrl.trim() && !isSafeHttpUrl(fileUrl.trim())) {
      setFormError('Attachment link must start with https:// or http://');
      return;
    }

    try {
      await createResource.mutateAsync({
        title: title.trim(),
        description: description.trim() || null,
        subject,
        grade,
        type,
        language,
        content: content.trim(),
        file_url: fileUrl.trim() || null,
        is_shared: true,
      });
      resetCreateForm();
      setShowCreateModal(false);
      showToast('Resource published to the library.', 'success');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to share resource.');
    }
  };

  const handleDownload = (resource: Resource) => {
    const safeName = resource.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60) || 'resource';
    const text = [
      resource.title,
      `Subject: ${resource.subject} | Grade ${resource.grade} | Language: ${resource.language}`,
      `Type: ${resourceTypes.find((t) => t.value === resource.type)?.label || resource.type}`,
      `School: ${resource.school?.name || 'Kganya Partner School'}`,
      '',
      resource.description ? `Summary:\n${resource.description}\n` : '',
      'Content:',
      resource.content,
    ]
      .filter(Boolean)
      .join('\n');

    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeName}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`Downloaded "${resource.title}".`, 'info');
  };

  const handleRate = async (resourceId: string, rating: number) => {
    try {
      const updated = await rateResource.mutateAsync({ resourceId, rating });
      if (activeResource?.id === resourceId) {
        setActiveResource(updated);
      }
      showToast(`Saved ${rating}-star rating.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save rating.', 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteResource) return;
    try {
      await deleteResource.mutateAsync(confirmDeleteResource.id);
      if (activeResource?.id === confirmDeleteResource.id) {
        setActiveResource(null);
      }
      setConfirmDeleteResource(null);
      showToast('Resource deleted.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete resource.', 'error');
    }
  };

  const canDelete = (r: Resource) =>
    !!user && (r.creator_id === user.id || (user.role === 'admin' && r.school_id === user.school_id));

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-serif font-bold text-primary">Resource Library</h1>
          <p className="text-on-surface-variant text-sm sm:text-base">
            Browse, print, rate, and share CAPS-aligned educational materials
          </p>
        </div>
        <Button onClick={() => setShowCreateModal(true)} className="self-start sm:self-auto">
          <Plus className="w-4 h-4 mr-2" />
          Share Resource
        </Button>
      </div>

      {!school && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-amber-900">
            Register your school to start publishing resources to the shared library.
          </p>
          <Link to="/register">
            <Button size="sm" variant="outline">Register School</Button>
          </Link>
        </div>
      )}

      {loadError && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm">
          {loadError instanceof Error ? loadError.message : 'Unable to load resources.'}
        </div>
      )}

      {/* Filters & View Toggle */}
      <Card padding="md" elevated>
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="flex-1 relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-outline" />
            <input
              type="text"
              placeholder="Search titles, summaries, or subjects..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-surface border border-primary/15 rounded-lg focus-ghost text-sm text-primary placeholder:text-outline"
            />
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5">
            <select
              value={selectedSubject}
              onChange={(e) => {
                setSelectedSubject(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by subject"
              className="px-3.5 py-2.5 bg-surface border border-primary/15 rounded-lg focus-ghost text-sm text-primary"
            >
              <option value="">All Subjects</option>
              {subjectOptions.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>

            <select
              value={selectedGrade}
              onChange={(e) => {
                setSelectedGrade(e.target.value ? parseInt(e.target.value, 10) : '');
                setPage(1);
              }}
              aria-label="Filter by grade"
              className="px-3.5 py-2.5 bg-surface border border-primary/15 rounded-lg focus-ghost text-sm text-primary"
            >
              <option value="">All Grades</option>
              {grades.map((g) => (
                <option key={g} value={g}>Grade {g}</option>
              ))}
            </select>

            <select
              value={selectedType}
              onChange={(e) => {
                setSelectedType(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by type"
              className="px-3.5 py-2.5 bg-surface border border-primary/15 rounded-lg focus-ghost text-sm text-primary col-span-2 sm:col-span-1"
            >
              <option value="">All Types</option>
              {resourceTypes.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>

            {/* Segmented Grid/List View Control */}
            <div className="hidden sm:inline-flex items-center p-1 bg-surface-container rounded-lg border border-primary/[0.06]">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label="Grid view"
                aria-pressed={viewMode === 'grid'}
                className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-white text-primary shadow-sm'
                    : 'text-on-surface-variant hover:text-primary'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                aria-label="List view"
                aria-pressed={viewMode === 'list'}
                className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-white text-primary shadow-sm'
                    : 'text-on-surface-variant hover:text-primary'
                }`}
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {(activeFilterCount > 0 || !isLoading) && (
          <div className="mt-3 pt-3 border-t border-outline-variant flex items-center justify-between gap-2 text-xs text-on-surface-variant">
            <span className="tabular-nums">
              {filteredResources.length} {filteredResources.length === 1 ? 'resource' : 'resources'}
              {activeFilterCount > 0 ? ` · ${activeFilterCount} filter${activeFilterCount > 1 ? 's' : ''} active` : ''}
            </span>
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 font-semibold text-secondary hover:underline cursor-pointer"
              >
                <X className="w-3.5 h-3.5" /> Clear filters
              </button>
            )}
          </div>
        )}
      </Card>

      {/* Content */}
      {isLoading ? (
        <SkeletonCardGrid count={6} columns={3} />
      ) : pagedResources.length === 0 ? (
        <Card padding="lg" elevated className="text-center">
          <BookOpen className="w-12 h-12 text-outline mx-auto mb-4" />
          <h3 className="text-xl font-serif font-semibold text-primary">No resources found</h3>
          <p className="text-on-surface-variant mt-2 mb-6 text-sm">
            {activeFilterCount > 0
              ? 'No materials match your current filters.'
              : 'Be the first educator to share a resource with partner schools.'}
          </p>
          <div className="flex items-center justify-center gap-3 flex-wrap">
            {activeFilterCount > 0 && (
              <Button variant="outline" onClick={clearFilters}>
                Clear Filters
              </Button>
            )}
            <Button onClick={() => setShowCreateModal(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Share Resource
            </Button>
          </div>
        </Card>
      ) : (
        <>
          {viewMode === 'grid' ? (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {pagedResources.map((resource) => {
                const { icon: TypeIcon, tint } = getTypeVisual(resource.type);
                const typeLabel =
                  resourceTypes.find((t) => t.value === resource.type)?.label || resource.type;
                return (
                  <Card
                    key={resource.id}
                    padding="md"
                    elevated
                    onClick={() => setActiveResource(resource)}
                    className="flex flex-col h-full"
                  >
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${tint}`}>
                          <TypeIcon className="w-3.5 h-3.5" />
                        </span>
                        <span className="text-xs font-medium text-on-surface-variant truncate">
                          {typeLabel}
                        </span>
                      </div>
                      {resource.rating > 0 && (
                        <div className="flex items-center gap-1 text-xs font-semibold text-primary tabular-nums shrink-0">
                          <Star className="w-3.5 h-3.5 text-secondary fill-secondary" />
                          {resource.rating.toFixed(1)}
                        </div>
                      )}
                    </div>

                    <h3 className="font-serif font-semibold text-lg text-primary mb-1.5 line-clamp-2 leading-snug">
                      {resource.title}
                    </h3>
                    <p className="text-sm text-on-surface-variant line-clamp-2 mb-4 flex-1">
                      {resource.description || resource.content}
                    </p>

                    <p className="text-xs text-on-surface-variant mb-4">
                      Grade {resource.grade}
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      {resource.subject}
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      {resource.language}
                    </p>

                    <div className="flex items-center justify-between pt-3 border-t border-outline-variant">
                      <div className="flex items-center gap-1.5 text-xs text-on-surface-variant truncate">
                        <User className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{resource.school?.name || 'Partner School'}</span>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDownload(resource);
                        }}
                        title="Download study sheet"
                        aria-label={`Download ${resource.title}`}
                      >
                        <Download className="w-4 h-4" />
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          ) : (
            <div className="space-y-2.5">
              {pagedResources.map((resource) => {
                const { icon: TypeIcon, tint } = getTypeVisual(resource.type);
                const typeLabel =
                  resourceTypes.find((t) => t.value === resource.type)?.label || resource.type;
                return (
                  <Card
                    key={resource.id}
                    padding="md"
                    elevated
                    onClick={() => setActiveResource(resource)}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                        <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${tint}`}>
                          <TypeIcon className="w-5 h-5" />
                        </span>
                        <div className="min-w-0">
                          <h3 className="font-serif font-semibold text-base text-primary truncate">
                            {resource.title}
                          </h3>
                          <p className="text-xs text-on-surface-variant mt-0.5 flex flex-wrap items-center gap-1.5">
                            <span>{typeLabel}</span>
                            <span aria-hidden="true">·</span>
                            <span>Grade {resource.grade}</span>
                            <span aria-hidden="true">·</span>
                            <span>{resource.subject}</span>
                            <span aria-hidden="true">·</span>
                            <span>{resource.language}</span>
                            <span aria-hidden="true">·</span>
                            <span>{resource.school?.name || 'Partner School'}</span>
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0 self-end sm:self-auto">
                        {resource.rating > 0 && (
                          <span className="flex items-center gap-1 text-xs font-semibold text-primary tabular-nums">
                            <Star className="w-3.5 h-3.5 text-secondary fill-secondary" />
                            {resource.rating.toFixed(1)}
                          </span>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDownload(resource);
                          }}
                          title="Download study sheet"
                          aria-label={`Download ${resource.title}`}
                        >
                          <Download className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <p className="text-sm text-on-surface-variant tabular-nums">
                Showing {(currentPage - 1) * PAGE_SIZE + 1}–
                {Math.min(currentPage * PAGE_SIZE, filteredResources.length)} of {filteredResources.length}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="w-4 h-4 mr-1" /> Prev
                </Button>
                <span className="text-sm font-medium text-primary px-2 tabular-nums">
                  {currentPage} / {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Create Resource Modal */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => {
          setShowCreateModal(false);
          setFormError('');
        }}
        title="Share Educational Resource"
        size="lg"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm">
              {formError}
            </div>
          )}

          <Input
            label="Resource Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Grade 12 Calculus Revision Worksheet"
            required
          />

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-primary mb-2 label-md">Subject</label>
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg bg-white border border-primary/15 text-primary focus-ghost"
              >
                {subjectOptions.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-primary mb-2 label-md">Grade</label>
              <select
                value={grade}
                onChange={(e) => setGrade(Number(e.target.value))}
                className="w-full px-3 py-2.5 rounded-lg bg-white border border-primary/15 text-primary focus-ghost"
              >
                {grades.map((g) => (
                  <option key={g} value={g}>Grade {g}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-primary mb-2 label-md">Type</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as typeof type)}
                className="w-full px-3 py-2.5 rounded-lg bg-white border border-primary/15 text-primary focus-ghost"
              >
                {resourceTypes.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-primary mb-2 label-md">Language</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg bg-white border border-primary/15 text-primary focus-ghost"
              >
                {languages.map((l) => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
            </div>
            <Input
              label="External Attachment URL (optional)"
              type="url"
              value={fileUrl}
              onChange={(e) => setFileUrl(e.target.value)}
              placeholder="https://..."
            />
          </div>

          <Input
            label="Short Summary (optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Brief overview for teachers browsing the library"
          />

          <div>
            <label className="block text-sm font-medium text-primary mb-2 label-md">
              Resource Content / Study Notes
            </label>
            <textarea
              rows={5}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              required
              placeholder="Write the lesson plan, worksheet questions, lab instructions, or memorandum notes..."
              className="w-full px-4 py-2.5 rounded-lg bg-white border border-primary/15 text-primary placeholder:text-outline/80 focus-ghost"
            />
          </div>

          <div className="flex gap-3 pt-4">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={() => setShowCreateModal(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="flex-1"
              isLoading={createResource.isPending}
              disabled={!school}
            >
              Publish Resource
            </Button>
          </div>
        </form>
      </Modal>

      {/* Resource Detail / Print / Rate Modal */}
      <Modal
        isOpen={!!activeResource}
        onClose={() => setActiveResource(null)}
        title={activeResource?.title || 'Resource Details'}
        size="2xl"
      >
        {activeResource && (
          <div className="space-y-6">
            <div ref={printRef} className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-on-surface-variant">
                <Badge variant="secondary">
                  {resourceTypes.find((t) => t.value === activeResource.type)?.label || activeResource.type}
                </Badge>
                <span aria-hidden="true">·</span>
                <span>Grade {activeResource.grade}</span>
                <span aria-hidden="true">·</span>
                <span>{activeResource.subject}</span>
                <span aria-hidden="true">·</span>
                <span>{activeResource.language}</span>
              </div>

              <div className="text-sm text-on-surface-variant">
                Shared by <span className="font-semibold text-primary">{activeResource.school?.name || 'Partner School'}</span>
              </div>

              {activeResource.description && (
                <p className="text-on-surface-variant italic text-sm">{activeResource.description}</p>
              )}

              <div className="p-5 rounded-xl bg-surface border border-primary/[0.06] whitespace-pre-wrap text-sm text-primary leading-relaxed font-sans">
                {activeResource.content}
              </div>

              {isSafeHttpUrl(activeResource.file_url) && (
                <a
                  href={activeResource.file_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-sm font-semibold text-secondary hover:underline no-print"
                >
                  <ExternalLink className="w-4 h-4" />
                  Open External Attachment
                </a>
              )}
            </div>

            {/* Rating & actions */}
            <div className="pt-4 border-t border-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
              <div className="space-y-1">
                <p className="text-xs font-medium text-on-surface-variant tabular-nums">
                  Rate this resource ({activeResource.rating_count} reviews)
                </p>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((value) => {
                    const filled = value <= (activeResource.user_rating ?? Math.round(activeResource.rating));
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => handleRate(activeResource.id, value)}
                        className="p-1 hover:scale-110 transition-transform cursor-pointer"
                        aria-label={`Rate ${value} stars`}
                      >
                        <Star
                          className={`w-5 h-5 ${
                            filled ? 'text-secondary fill-secondary' : 'text-outline'
                          }`}
                        />
                      </button>
                    );
                  })}
                  {activeResource.rating > 0 && (
                    <span className="ml-2 text-sm font-semibold text-primary tabular-nums">
                      {activeResource.rating.toFixed(1)}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => handlePrint()}>
                  <Printer className="w-4 h-4 mr-1.5" /> Print / PDF
                </Button>
                <Button variant="outline" size="sm" onClick={() => handleDownload(activeResource)}>
                  <Download className="w-4 h-4 mr-1.5" /> Download
                </Button>
                {canDelete(activeResource) && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setConfirmDeleteResource(activeResource)}
                    className="text-red-700 hover:bg-red-50 hover:text-red-800"
                  >
                    <Trash2 className="w-4 h-4 mr-1.5" /> Delete
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Confirm Delete Resource Dialog */}
      <ConfirmDialog
        isOpen={Boolean(confirmDeleteResource)}
        onClose={() => setConfirmDeleteResource(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Resource?"
        description={`Are you sure you want to permanently remove "${confirmDeleteResource?.title ?? 'this resource'}" from the shared library?`}
        confirmLabel="Delete Resource"
        destructive
        isLoading={deleteResource.isPending}
      />
    </div>
  );
}