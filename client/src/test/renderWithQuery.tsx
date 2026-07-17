import type { ReactElement } from "react";
import { render } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";

interface RenderWithQueryOptions {
  /** Route pattern to match, e.g. "/tickets/:id" — needed for components that call useParams(). */
  path?: string;
  /** Initial history entry, e.g. "/tickets/1". Defaults to `path`. */
  route?: string;
}

export function renderWithQuery(ui: ReactElement, options?: RenderWithQueryOptions) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  const content = options?.path ? (
    <Routes>
      <Route path={options.path} element={ui} />
    </Routes>
  ) : (
    ui
  );

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[options?.route ?? options?.path ?? "/"]}>
        {content}
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
