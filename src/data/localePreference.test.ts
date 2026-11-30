import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import { LOCALE_STORAGE_KEY, localeBootScript } from './localePreference';
import { routes } from './routes';

interface BootResult {
  replaced: string | null;
  visibility: string;
  stored: string | null;
  choose: (value: string | null) => void;
}

const boot = (pathname: string, stored: string | null, search = '', hash = ''): BootResult => {
  let replaced: string | null = null;
  const memory = new Map<string, string>();
  if (stored) memory.set(LOCALE_STORAGE_KEY, stored);
  const documentElement = { style: { visibility: '' } };
  const context = vm.createContext({
    location: {
      pathname,
      search,
      hash,
      replace: (url: string) => {
        replaced = url;
      },
    },
    localStorage: {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => {
        memory.set(key, value);
      },
    },
    document: {
      documentElement,
      addEventListener(this: { listener?: (event: unknown) => void }, _type: string, listener: (event: unknown) => void) {
        this.listener = listener;
      },
    },
  });
  vm.runInContext(localeBootScript(), context);
  context.__choice = null;
  return {
    replaced,
    visibility: documentElement.style.visibility,
    get stored() {
      return memory.get(LOCALE_STORAGE_KEY) ?? null;
    },
    choose: (value: string | null) => {
      context.__choice = value;
      vm.runInContext(`document.listener({target:{closest:function(selector){if(selector!=='[data-set-locale]'||globalThis.__choice==null)return null;return{getAttribute:function(){return globalThis.__choice;}};}}})`, context);
    },
  };
};

describe('default language', () => {
  it('sends a first visit to / toward Valencian and remembers an explicit choice', () => {
    expect(LOCALE_STORAGE_KEY).toBe('clandestina-lang');
    expect(localeBootScript()).toContain(JSON.stringify(routes.home.es));
    expect(localeBootScript()).toContain(JSON.stringify(routes.home.va));

    const fresh = boot('/', null, '?utm=fiesta', '#contacto');
    expect(fresh.replaced).toBe('/va/?utm=fiesta#contacto');
    expect(fresh.visibility).toBe('hidden');

    const spanish = boot('/', 'es');
    expect(spanish.replaced).toBeNull();
    expect(spanish.visibility).toBe('');

    const valencianChoice = boot('/', 'va');
    expect(valencianChoice.replaced).toBe('/va/');

    const unknown = boot('/', 'fr');
    expect(unknown.replaced).toBe('/va/');
  });

  it('leaves indexed language URLs on the path that was requested', () => {
    const paths = [
      routes.home.va,
      routes.moros.es,
      routes.moros.va,
      routes.zone.es,
      routes.zone.va,
      '/esta-pagina-no-existe',
    ];
    for (const path of paths) {
      expect(boot(path, null).replaced, path).toBeNull();
      expect(boot(path, 'es').replaced, path).toBeNull();
      expect(boot(path, 'va').replaced, path).toBeNull();
    }
    expect(boot('/moros-y-cristianos', null).replaced).toBeNull();
  });

  it('writes only es or va when the language switch is used', () => {
    const page = boot('/va/', null);
    page.choose('es');
    expect(page.stored).toBe('es');
    expect(page.replaced).toBeNull();

    const again = boot('/', page.stored);
    expect(again.replaced).toBeNull();

    again.choose('va');
    expect(again.stored).toBe('va');
    again.choose('en');
    expect(again.stored).toBe('va');
    again.choose(null);
    expect(again.stored).toBe('va');
  });
});
