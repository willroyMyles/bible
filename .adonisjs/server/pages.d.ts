import '@adonisjs/inertia/types'

import type React from 'react'
import type { Prettify } from '@adonisjs/core/types/common'

type ExtractProps<T> =
  T extends React.FC<infer Props>
    ? Prettify<Omit<Props, 'children'>>
    : T extends React.Component<infer Props>
      ? Prettify<Omit<Props, 'children'>>
      : never

declare module '@adonisjs/inertia/types' {
  export interface InertiaPages {
    'atlas_entry': ExtractProps<(typeof import('../../inertia/pages/atlas_entry.tsx'))['default']>
    'atlas': ExtractProps<(typeof import('../../inertia/pages/atlas.tsx'))['default']>
    'bible': ExtractProps<(typeof import('../../inertia/pages/bible.tsx'))['default']>
    'concordance': ExtractProps<(typeof import('../../inertia/pages/concordance.tsx'))['default']>
    'cross_references': ExtractProps<(typeof import('../../inertia/pages/cross_references.tsx'))['default']>
    'dashboard': ExtractProps<(typeof import('../../inertia/pages/dashboard.tsx'))['default']>
    'errors/not_found': ExtractProps<(typeof import('../../inertia/pages/errors/not_found.tsx'))['default']>
    'errors/server_error': ExtractProps<(typeof import('../../inertia/pages/errors/server_error.tsx'))['default']>
    'family_tree': ExtractProps<(typeof import('../../inertia/pages/family_tree.tsx'))['default']>
    'home': ExtractProps<(typeof import('../../inertia/pages/home.tsx'))['default']>
    'name_entry': ExtractProps<(typeof import('../../inertia/pages/name_entry.tsx'))['default']>
    'names': ExtractProps<(typeof import('../../inertia/pages/names.tsx'))['default']>
    'reference_graph': ExtractProps<(typeof import('../../inertia/pages/reference_graph.tsx'))['default']>
    'reference': ExtractProps<(typeof import('../../inertia/pages/reference.tsx'))['default']>
    'study_notes': ExtractProps<(typeof import('../../inertia/pages/study_notes.tsx'))['default']>
  }
}
