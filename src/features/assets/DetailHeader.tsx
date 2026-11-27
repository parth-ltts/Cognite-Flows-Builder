import { Badge } from '@cognite/aura/components/badge';

type DetailHeaderProps = {
  title: string;
  externalId: string;
  description: string | null;
  tags: string[];
  /** Label and value pairs shown under the title. */
  facts?: Array<[label: string, value: string]>;
};

export function DetailHeader({ title, externalId, description, tags, facts = [] }: DetailHeaderProps) {
  return (
    <header className="flex flex-col gap-1">
      <h2 className="text-xl font-medium">{title}</h2>
      <p className="text-muted-foreground">{externalId}</p>
      {description ? <p>{description}</p> : null}
      {tags.length > 0 ? (
        <ul className="flex flex-wrap gap-2" aria-label="Tags">
          {tags.map((tag) => (
            <li key={tag}>
              <Badge variant="mountain">{tag}</Badge>
            </li>
          ))}
        </ul>
      ) : null}
      {facts.length > 0 ? (
        <dl className="mt-2 grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1">
          {facts.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-muted-foreground">{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </header>
  );
}
