import { CheckCheck } from "./check-check";

/**
 * A phone showing one weekly note as a family receives it. An illustration of
 * the real thing: the text comes from the same draftNote() the teacher's page
 * uses, so the landing page can never promise a note the product doesn't write.
 */
export function NotePhone({ note, contact }: { note: string; contact: string }) {
  return (
    <figure className="mx-auto w-full max-w-[310px]" aria-label={`A weekly note, as ${contact} receives it on their phone`}>
      <div className="overflow-hidden rounded-[2rem] border-[7px] border-neutral-900 bg-[#efeae2] shadow-2xl dark:border-neutral-700 dark:bg-[#0b141a]">
        <div className="flex items-center gap-2.5 bg-[#075e54] px-3 py-2.5 text-white dark:bg-[#1f2c34]">
          <span aria-hidden className="flex size-8 items-center justify-center rounded-full bg-white/20 text-[13px] font-semibold">
            {contact.slice(0, 1)}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[14px] font-semibold leading-tight">{contact}</span>
            <span className="block text-[11px] text-white/75">online</span>
          </span>
        </div>
        <div className="space-y-2 px-3 pb-5 pt-4">
          <p className="mx-auto w-fit rounded-md bg-white/80 px-2 py-0.5 text-[11px] text-neutral-600 shadow-sm dark:bg-[#182229] dark:text-neutral-300">
            Monday
          </p>
          <div className="ml-auto max-w-[92%] rounded-lg rounded-tr-none bg-[#d9fdd3] px-3 py-2 text-[13px] leading-snug text-neutral-900 shadow-sm dark:bg-[#005c4b] dark:text-neutral-50">
            <p className="whitespace-pre-line">{note}</p>
            <p className="mt-1 flex items-center justify-end gap-1 text-[10px] text-neutral-500 dark:text-neutral-300">
              9:12 am <CheckCheck />
            </p>
          </div>
        </div>
      </div>
      <figcaption className="sr-only">{note}</figcaption>
    </figure>
  );
}
