"use client";

import { startTransition } from "react";

/**
 * onSubmit que despacha un action de useActionState sin el "reset" automático
 * de React 19 en <form action>: si hay errores, lo escrito queda en los campos.
 */
export function submitWith(dispatch: (fd: FormData) => void) {
  return (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => dispatch(fd));
  };
}
