import { Card, CardContent } from '@/components/ui/card'

export function ComingSoon({ title }: { title: string }) {
  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="mb-6 text-2xl font-bold text-slate-900">{title}</h1>
      <Card>
        <CardContent className="py-12 text-center text-sm text-slate-500">
          This section is coming up next. 🚧
        </CardContent>
      </Card>
    </div>
  )
}
