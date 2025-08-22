import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import ReactQuill from 'react-quill';
import 'react-quill/dist/quill.snow.css';
import {
  DocumentTextIcon,
  ArrowLeftIcon,
  EyeIcon,
  PrinterIcon,
  ShareIcon,
  CloudArrowUpIcon,
} from '@heroicons/react/24/outline';
import { documentsAPI } from '../../services/api';
import LoadingSpinner from '../../components/UI/LoadingSpinner';
import toast from 'react-hot-toast';

interface DocumentFormData {
  title: string;
  type: string;
  content: string;
  tags?: string;
}

const schema = yup.object({
  title: yup.string().required('Title is required'),
  type: yup.string().required('Document type is required'),
  content: yup.string().required('Content is required'),
  tags: yup.string(),
});

const DocumentEditor: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [document, setDocument] = useState<any>(null);
  const [content, setContent] = useState('');
  const [previewMode, setPreviewMode] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
    watch,
  } = useForm<DocumentFormData>({
    resolver: yupResolver(schema),
    defaultValues: {
      title: '',
      type: 'contract',
      content: '',
      tags: '',
    },
  });

  const watchedValues = watch();

  useEffect(() => {
    if (id && id !== 'new') {
      fetchDocument();
    }
  }, [id]);

  // Auto-save functionality
  useEffect(() => {
    if (id && id !== 'new' && document) {
      const timer = setTimeout(() => {
        autoSave();
      }, 30000); // Auto-save every 30 seconds

      return () => clearTimeout(timer);
    }
  }, [watchedValues, content]);

  const fetchDocument = async () => {
    try {
      setLoading(true);
      const response = await documentsAPI.getById(id!);
      const doc = response.data;
      setDocument(doc);
      setValue('title', doc.title);
      setValue('type', doc.type);
      setValue('content', doc.content);
      setValue('tags', doc.tags?.join(', ') || '');
      setContent(doc.content);
    } catch (error: any) {
      toast.error('Failed to load document');
      navigate('/documents');
    } finally {
      setLoading(false);
    }
  };

  const autoSave = async () => {
    if (!document || saving) return;

    try {
      const formData = {
        ...watchedValues,
        content,
        tags: watchedValues.tags?.split(',').map(tag => tag.trim()).filter(Boolean) || [],
      };

      await documentsAPI.update(document.id, formData);
      setLastSaved(new Date());
    } catch (error) {
      // Silent fail for auto-save
    }
  };

  const onSubmit = async (data: DocumentFormData) => {
    try {
      setSaving(true);
      const formData = {
        ...data,
        content,
        tags: data.tags?.split(',').map(tag => tag.trim()).filter(Boolean) || [],
      };

      if (id === 'new') {
        await documentsAPI.create(formData);
        toast.success('Document created successfully');
      } else {
        await documentsAPI.update(id!, formData);
        toast.success('Document updated successfully');
      }
      
      navigate('/documents');
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to save document');
    } finally {
      setSaving(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: watchedValues.title,
          text: 'Check out this document',
          url: window.location.href,
        });
      } catch (error) {
        // User cancelled sharing
      }
    } else {
      // Fallback: copy to clipboard
      navigator.clipboard.writeText(window.location.href);
      toast.success('Link copied to clipboard');
    }
  };

  const quillModules = {
    toolbar: [
      [{ 'header': [1, 2, 3, 4, 5, 6, false] }],
      ['bold', 'italic', 'underline', 'strike'],
      [{ 'list': 'ordered'}, { 'list': 'bullet' }],
      [{ 'script': 'sub'}, { 'script': 'super' }],
      [{ 'indent': '-1'}, { 'indent': '+1' }],
      [{ 'direction': 'rtl' }],
      [{ 'color': [] }, { 'background': [] }],
      [{ 'font': [] }],
      [{ 'align': [] }],
      ['link', 'image', 'video'],
      ['clean']
    ],
  };

  const quillFormats = [
    'header', 'font', 'size',
    'bold', 'italic', 'underline', 'strike', 'blockquote',
    'list', 'bullet', 'indent',
    'link', 'image', 'video',
    'color', 'background',
    'align', 'script'
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <button
            onClick={() => navigate('/documents')}
            className="inline-flex items-center px-3 py-2 border border-gray-300 shadow-sm text-sm leading-4 font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 transition-colors"
          >
            <ArrowLeftIcon className="-ml-0.5 mr-2 h-4 w-4" />
            Back to Documents
          </button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              {id === 'new' ? 'Create Document' : 'Edit Document'}
            </h1>
            {lastSaved && (
              <p className="text-sm text-gray-500">
                Last saved: {lastSaved.toLocaleTimeString()}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center space-x-3">
          <button
            type="button"
            onClick={() => setPreviewMode(!previewMode)}
            className="inline-flex items-center px-3 py-2 border border-gray-300 shadow-sm text-sm leading-4 font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 transition-colors"
          >
            <EyeIcon className="-ml-0.5 mr-2 h-4 w-4" />
            {previewMode ? 'Edit' : 'Preview'}
          </button>
          
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center px-3 py-2 border border-gray-300 shadow-sm text-sm leading-4 font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 transition-colors"
          >
            <PrinterIcon className="-ml-0.5 mr-2 h-4 w-4" />
            Print
          </button>
          
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center px-3 py-2 border border-gray-300 shadow-sm text-sm leading-4 font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 transition-colors"
          >
            <ShareIcon className="-ml-0.5 mr-2 h-4 w-4" />
            Share
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <div className="bg-white shadow-soft rounded-lg overflow-hidden">
          {/* Document Info */}
          <div className="p-6 border-b border-gray-200">
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label htmlFor="title" className="block text-sm font-medium text-gray-700">
                  Document Title *
                </label>
                <div className="mt-1">
                  <input
                    type="text"
                    {...register('title')}
                    className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                    placeholder="Enter document title"
                  />
                </div>
                {errors.title && (
                  <p className="mt-1 text-sm text-red-600">{errors.title.message}</p>
                )}
              </div>

              <div>
                <label htmlFor="type" className="block text-sm font-medium text-gray-700">
                  Document Type *
                </label>
                <div className="mt-1">
                  <select
                    {...register('type')}
                    className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                  >
                    <option value="contract">Contract</option>
                    <option value="proposal">Proposal</option>
                    <option value="invoice">Invoice</option>
                    <option value="report">Report</option>
                    <option value="letter">Letter</option>
                    <option value="memo">Memo</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                {errors.type && (
                  <p className="mt-1 text-sm text-red-600">{errors.type.message}</p>
                )}
              </div>
            </div>

            <div className="mt-6">
              <label htmlFor="tags" className="block text-sm font-medium text-gray-700">
                Tags
              </label>
              <div className="mt-1">
                <input
                  type="text"
                  {...register('tags')}
                  className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                  placeholder="Enter tags separated by commas"
                />
              </div>
              <p className="mt-1 text-sm text-gray-500">
                Separate multiple tags with commas (e.g., legal, contract, client)
              </p>
            </div>
          </div>

          {/* Content Editor */}
          <div className="p-6">
            <label className="block text-sm font-medium text-gray-700 mb-4">
              Document Content *
            </label>
            
            {previewMode ? (
              <div className="min-h-96 p-6 border border-gray-300 rounded-md bg-gray-50">
                <div 
                  className="prose max-w-none"
                  dangerouslySetInnerHTML={{ __html: content }}
                />
              </div>
            ) : (
              <div className="border border-gray-300 rounded-md">
                <ReactQuill
                  theme="snow"
                  value={content}
                  onChange={setContent}
                  modules={quillModules}
                  formats={quillFormats}
                  style={{ minHeight: '400px' }}
                  placeholder="Start writing your document..."
                />
              </div>
            )}
            
            {errors.content && (
              <p className="mt-1 text-sm text-red-600">{errors.content.message}</p>
            )}
          </div>

          {/* Actions */}
          <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 flex items-center justify-between">
            <div className="text-sm text-gray-500">
              {content.length} characters
            </div>
            
            <div className="flex items-center space-x-3">
              <button
                type="button"
                onClick={() => navigate('/documents')}
                className="inline-flex items-center px-4 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 transition-colors"
              >
                Cancel
              </button>
              
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {saving ? (
                  <>
                    <LoadingSpinner size="sm" className="mr-2" />
                    Saving...
                  </>
                ) : (
                  <>
                    <CloudArrowUpIcon className="-ml-1 mr-2 h-5 w-5" />
                    {id === 'new' ? 'Create Document' : 'Save Changes'}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
};

export default DocumentEditor;