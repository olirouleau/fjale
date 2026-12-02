import { useState } from 'react'
import { Star } from 'lucide-react'
import type { UserRepository } from '../data/repository'
import type { Vocabulary } from '../domain/schemas'

export function FavoriteButton({ word, favorite, repository, onChange }: {
  word: Vocabulary; favorite: boolean; repository: UserRepository; onChange?: (favorite: boolean) => void
}) {
  const [local, setLocal] = useState<boolean>()
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)
  const selected = local ?? favorite

  async function toggle() {
    setSaving(true)
    setFailed(false)
    try {
      await repository.setFavorite(word.id, !selected)
      setLocal(!selected)
      onChange?.(!selected)
    } catch { setFailed(true) } finally { setSaving(false) }
  }

  return <span className="favorite-control">
    <button className="icon-button" type="button" disabled={saving} aria-pressed={selected}
      aria-label={`Favorite ${word.albanian}`} onClick={() => void toggle()}>
      <Star size={18} fill={selected ? 'currentColor' : 'none'} aria-hidden="true" />
    </button>
    {failed && <small role="alert">Could not save favorite.</small>}
  </span>
}
