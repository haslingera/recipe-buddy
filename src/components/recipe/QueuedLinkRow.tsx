import { IconButton, MediaRow } from '@/components/ui';
import { LinkIcon, XIcon } from '@/components/ui/icons';
import { useLanguage } from '@/i18n';
import type { QueuedLink } from '@/lib/linkQueue';
import { shortSource } from '@/lib/source';
import { colors } from '@/theme';

type Props = {
  link: QueuedLink;
  /** A link that is ready opens its review form. */
  onOpen: () => void;
  onRemove: () => void;
};

/** A link added without a connection, on the overview above the recipes: what became of it, and a way to remove it. */
export function QueuedLinkRow({ link, onOpen, onRemove }: Props) {
  const { t } = useLanguage();
  const ready = link.state === 'ready' && link.result;
  const site = shortSource(link.url) ?? link.url;
  const note = {
    waiting: t('queue.waiting'),
    reading: t('queue.reading'),
    ready: t('queue.ready'),
    failed: link.failure === 'blocked' ? t('queue.blocked') : t('queue.failed'),
    limit: t('queue.limit'),
  }[link.state];

  return (
    <MediaRow
      title={ready ? link.result!.draft.title || site : site}
      description={note}
      descriptionTone={ready || link.state === 'failed' ? 'accent' : undefined}
      media={<LinkIcon size={22} color={colors.muted} />}
      onPress={ready ? onOpen : undefined}
      trailing={<IconButton size="small" tone="muted" icon={XIcon} label={t('queue.remove', { site })} onPress={onRemove} />}
    />
  );
}
