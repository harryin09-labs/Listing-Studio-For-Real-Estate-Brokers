import { DEFAULT_FACTS } from '../types';
import { processUploadedPhoto } from './lightFix';
import { buildTemplateKit } from './templateKit';

export async function loadDemoProject() {
  const facts = { ...DEFAULT_FACTS, homeType: '2 BHK apartment', nearby: '', amenities: '', lightFacing: '' };
  const photos = [];
  for (const [index, name] of ['Living room', 'Kitchen', 'Bedroom', 'Balcony'].entries()) {
    const response = await fetch(`${import.meta.env.BASE_URL}demo/${name.toLowerCase().replaceAll(' ', '-')}.jpg`);
    if (!response.ok) throw new Error('Could not load the demo photos.');
    const blob = await response.blob();
    photos.push(await processUploadedPhoto(new File([blob], `${name}.jpg`, { type: blob.type }), index, true));
  }
  return { facts, photos, kit: buildTemplateKit(facts, photos) };
}
