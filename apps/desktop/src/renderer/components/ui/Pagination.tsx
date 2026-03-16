import { Button } from "./Button";
import { useI18n } from "../../shared/i18n/useI18n";

type PaginationProps = {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
};

function getVisiblePages(currentPage: number, totalPages: number): number[] {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  if (currentPage <= 3) {
    return [1, 2, 3, 4, totalPages];
  }

  if (currentPage >= totalPages - 2) {
    return [1, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
  }

  return [1, currentPage - 1, currentPage, currentPage + 1, totalPages];
}

export function Pagination({ currentPage, totalPages, onPageChange }: PaginationProps) {
  const { t } = useI18n();

  if (totalPages <= 1) {
    return null;
  }

  const visiblePages = getVisiblePages(currentPage, totalPages);

  return (
    <nav className="app-pagination" aria-label={t("pagination.navLabel")}>
      <Button
        variant="ghost"
        disabled={currentPage === 1}
        aria-label={t("pagination.previousLabel")}
        onClick={() => onPageChange(currentPage - 1)}
      >
        {t("pagination.previous")}
      </Button>

      <div
        className="app-pagination-pages"
        aria-label={t("pagination.pageStatus", { currentPage, totalPages })}
      >
        {visiblePages.map((page, index) => {
          const previousPage = visiblePages[index - 1];
          const showGap = previousPage !== undefined && page - previousPage > 1;

          return (
            <span key={page} className="app-pagination-page-group">
              {showGap ? <span className="app-pagination-gap">…</span> : null}
              <Button
                variant={page === currentPage ? "secondary" : "ghost"}
                aria-current={page === currentPage ? "page" : undefined}
                onClick={() => onPageChange(page)}
              >
                {page}
              </Button>
            </span>
          );
        })}
      </div>

      <Button
        variant="ghost"
        disabled={currentPage === totalPages}
        aria-label={t("pagination.nextLabel")}
        onClick={() => onPageChange(currentPage + 1)}
      >
        {t("pagination.next")}
      </Button>
    </nav>
  );
}
