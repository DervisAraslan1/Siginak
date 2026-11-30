import { NativeModule, requireNativeModule } from 'expo';

export type ArchiveInfo = {
  id: string;
  source: string;
  title: string;
  name: string;
  description: string;
  language: string;
  date: string;
  articleCount: number;
  size: number;
  hasFulltext: boolean;
  mainPath: string;
};

export type SearchHit = { archiveId: string; path: string; title: string; snippet: string; score: number };
export type Suggestion = { archiveId: string; path: string; title: string };
export type Article = { archiveId: string; path: string; title: string; mimetype: string; html: string };
export type ArticleText = { archiveId: string; path: string; title: string; text: string };

declare class ZimModuleType extends NativeModule<{}> {
  openArchive(uriOrPath: string): Promise<ArchiveInfo>;
  listArchives(): ArchiveInfo[];
  closeArchive(id: string): void;
  search(query: string, limit: number, ids: string[] | null): Promise<SearchHit[]>;
  suggest(prefix: string, limit: number, ids: string[] | null): Promise<Suggestion[]>;
  getArticle(id: string, path: string): Promise<Article>;
  getArticleText(id: string, path: string, maxChars: number): Promise<ArticleText>;
  /** http://127.0.0.1:PORT/ANAHTAR — makale adresi: `${base}/${archiveId}/${path}` */
  startServer(): string;
}

export default requireNativeModule<ZimModuleType>('ZimModule');
