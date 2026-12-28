import TimelineModes from '~/components/timeline_modes'
import BibleTimeline from '~/components/bible_timeline'
import Page from '~/components/page'
import AppLayout from '~/layouts/app'

export default function Timeline() {
  return (
    <Page title="Chronological timeline" hideTitle>
      <TimelineModes />
      <BibleTimeline standalone />
    </Page>
  )
}
Timeline.layout = [AppLayout]
