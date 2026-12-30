import Form from "next/form";

export function AdminSearch({
  action,
  label,
  query,
  keep = {},
}: {
  action: string;
  label: string;
  query: string;
  /** Other values in the address to carry over. */
  keep?: Record<string, string>;
}) {
  return (
    <Form action={action} className="flex max-w-lg items-end gap-2">
      {Object.entries(keep).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <div className="grow">
        <label htmlFor="admin-search" className="mb-1.5 block font-semibold">
          {label}
        </label>
        <input id="admin-search" key={query} name="q" type="search" defaultValue={query} maxLength={120} className="field" />
      </div>
      <button className="btn btn-quiet min-h-11.5">Search</button>
    </Form>
  );
}
