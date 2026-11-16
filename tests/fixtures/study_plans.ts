import type { StudyPlan, StudyLesson } from '../../shared/study_plans.js'

export const studyPlan: StudyPlan = {
  slug: 'basic',
  title: 'Basic',
  level: 1,
  series: [
    {
      slug: 'foundations',
      title: 'Foundations',
      excerpt: 'A short study series.',
      lessons: [
        {
          slug: 'first-lesson',
          title: 'First lesson',
          excerpt: 'Begin your study here.',
          scripture: 'Genesis 1:1',
        },
        {
          slug: 'second-lesson',
          title: 'Second lesson',
          excerpt: 'Continue your study.',
          scripture: '',
        },
      ],
    },
  ],
}
export function studyLesson(slug = 'first-lesson'): StudyLesson {
  return {
    ...studyPlan.series[0].lessons.find((lesson) => lesson.slug === slug)!,
    teacher: 'Study teacher',
    duration: '12:00',
    youtubeId: 'abcdefghijk',
    videoUrl: 'https://bibletalk.tv/first-lesson.mp4',
    audioUrl: 'https://bibletalk.tv/first-lesson.mp3',
    paragraphs: [
      'This lesson is available to read inside the application.',
      'Reflect on what you have read.',
    ],
    textError: false,
    questions: ['What did you learn?'],
  }
}
