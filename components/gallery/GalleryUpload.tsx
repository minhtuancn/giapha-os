'use client'

import { useState, useRef } from 'react'

export default function GalleryUpload({
  familyId, userId, onUploaded,
}: {
  familyId: string
  userId: string
  onUploaded: () => void
}) {
  const [open, setOpen] = useState(false)
  const [files, setFiles] = useState<File[]>([])
  const [title, setTitle] = useState('')
  const [tags, setTags] = useState('')
  const [uploading, setUploading] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const handleUpload = async () => {
    if (!files.length) return
    setUploading(true)
    for (const file of files) {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('family_id', familyId)
      formData.append('uploaded_by', userId)
      formData.append('title', title)
      formData.append('tags', tags)
      await fetch(`${window.location.origin}/api/v1/gallery/upload`, {
        method: 'POST',
        body: formData,
      })
    }
    setUploading(false)
    setOpen(false)
    setFiles([])
    setTitle('')
    setTags('')
    onUploaded()
  }

  return (
    <>
      <button onClick={() => setOpen(true)}
        className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700">
        + Tải ảnh lên
      </button>
      {open && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center" onClick={() => setOpen(false)}>
          <div className="bg-white rounded-2xl p-6 w-full max-w-lg space-y-4" onClick={e => e.stopPropagation()}>
            <h3 className="font-bold text-lg">Tải ảnh lên</h3>
            <input type="text" placeholder="Tiêu đề (không bắt buộc)" value={title}
              onChange={e => setTitle(e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm" />
            <input type="text" placeholder="Tags (phân cách bằng dấu phẩy)" value={tags}
              onChange={e => setTags(e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm" />
            <div
              className="border-2 border-dashed border-gray-300 rounded-xl p-8 text-center cursor-pointer hover:border-blue-400"
              onClick={() => inputRef.current?.click()}
            >
              {files.length ? (
                <p className="text-sm text-gray-600">{files.length} file đã chọn</p>
              ) : (
                <p className="text-sm text-gray-500">Kéo thả ảnh vào đây hoặc click để chọn</p>
              )}
              <input ref={inputRef} type="file" multiple accept="image/*" className="hidden"
                onChange={e => setFiles(Array.from(e.target.files || []))} />
            </div>
            <div className="flex gap-2 justify-end">
              <button onClick={() => setOpen(false)} className="px-4 py-2 border rounded-lg text-sm">Hủy</button>
              <button onClick={handleUpload} disabled={uploading || !files.length}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm disabled:opacity-50">
                {uploading ? 'Đang tải...' : 'Tải lên'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
