import { Button } from "./ui/button";

interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

export function Pagination({ page, totalPages, onPageChange }: PaginationProps) {
  return (
    <nav className="my-6 flex items-center justify-center gap-4" aria-label="Pagination">
      {/* Math.min: a page typed into the URL may be past the end. */}
      <Button
        variant="outline"
        disabled={page <= 1}
        onClick={() => onPageChange(Math.min(page - 1, totalPages))}
      >
        Previous
      </Button>
      <span>
        Page {page} of {totalPages}
      </span>
      <Button
        variant="outline"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
      >
        Next
      </Button>
    </nav>
  );
}
