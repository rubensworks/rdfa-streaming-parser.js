import { DataFactory } from 'rdf-data-factory';
import 'jest-rdf';
import { Util } from '../lib/Util';

const DF = new DataFactory();

describe('Util', () => {
  it('should be constructable with undefined dataFactory and undefined baseIRI', () => {
    const instance = new Util(undefined, undefined);
    expect(instance).toBeInstanceOf(Util);
    expect((<any> instance).dataFactory).toBeInstanceOf(DataFactory);
    expect((<any> instance).baseIRI).toEqualRdfTerm(DF.namedNode(''));
  });

  it('should be constructable with non-undefined dataFactory and non-undefined baseIRI', () => {
    const dataFactory: any = { defaultGraph: () => 'abc', namedNode: () => DF.namedNode('abc') };
    const instance = new Util(dataFactory, 'abc');
    expect(instance).toBeInstanceOf(Util);
    expect((<any> instance).dataFactory).toBe(dataFactory);
    expect((<any> instance).baseIRI).toEqualRdfTerm(DF.namedNode('abc'));
  });

  describe('#parseNamespace', () => {
    it('should parse a tag without prefix attribute', () => {
      const attributes = {};
      expect(Util.parsePrefixes(attributes, {}, false)).toEqual({});
    });

    it('should parse a tag with empty prefix attribute', () => {
      const attributes = {
        prefix: '',
      };
      expect(Util.parsePrefixes(attributes, {}, false)).toEqual({});
    });

    it('should parse a tag with one prefix', () => {
      const attributes = {
        prefix: 'dc: http://purl.org/dc/terms/',
      };
      expect(Util.parsePrefixes(attributes, {}, false)).toEqual({
        dc: 'http://purl.org/dc/terms/',
      });
    });

    it('should parse a tag with two prefixes', () => {
      const attributes = {
        prefix: 'dc: http://purl.org/dc/terms/ abc: http://example.org',
      };
      expect(Util.parsePrefixes(attributes, {}, false)).toEqual({
        abc: 'http://example.org',
        dc: 'http://purl.org/dc/terms/',
      });
    });

    it('should parse a tag with one prefix and silently ignore invalid prefixes (1)', () => {
      const attributes = {
        prefix: 'dc: http://purl.org/dc/terms/ abc',
      };
      expect(Util.parsePrefixes(attributes, {}, false)).toEqual({
        dc: 'http://purl.org/dc/terms/',
      });
    });

    it('should parse a tag with one prefix and silently ignore invalid prefixes (2)', () => {
      const attributes = {
        prefix: 'dc: http://purl.org/dc/terms/ abc:',
      };
      expect(Util.parsePrefixes(attributes, {}, false)).toEqual({
        dc: 'http://purl.org/dc/terms/',
      });
    });

    it('should ignore words without a colon before a prefix', () => {
      const attributes = {
        prefix: 'abc dc: http://purl.org/dc/terms/',
      };
      expect(Util.parsePrefixes(attributes, {}, false)).toEqual({
        dc: 'http://purl.org/dc/terms/',
      });
    });

    it('should ignore mappings without a prefix name', () => {
      const attributes = {
        prefix: ': http://example.org/ dc: http://purl.org/dc/terms/',
      };
      expect(Util.parsePrefixes(attributes, {}, false)).toEqual({
        dc: 'http://purl.org/dc/terms/',
      });
    });

    it.each([
      [ 'a long word without a colon', 'a'.repeat(50_000) ],
      [ 'a long whitespace sequence', `abc${' '.repeat(50_000)}abc` ],
    ])('should parse %s in linear time', (name, invalid) => {
      const attributes = {
        prefix: `${invalid} dc: http://purl.org/dc/terms/`,
      };
      const start = performance.now();
      expect(Util.parsePrefixes(attributes, {}, false)).toEqual({
        dc: 'http://purl.org/dc/terms/',
      });
      expect(performance.now() - start).toBeLessThan(1_000);
    });

    it('should parse a tag without prefix attribute that inherits parent prefixes', () => {
      const attributes = {};
      expect(Util.parsePrefixes(attributes, {
        ex: 'http://example.org',
      }, false)).toEqual({
        ex: 'http://example.org',
      });
    });

    it('should parse a tag without prefixes that inherits parent prefixes', () => {
      const attributes = {
        prefix: '',
      };
      expect(Util.parsePrefixes(attributes, {
        ex: 'http://example.org',
      }, false)).toEqual({
        ex: 'http://example.org',
      });
    });

    it('should parse a tag with one prefix that combines parent prefixes', () => {
      const attributes = {
        prefix: 'dc: http://purl.org/dc/terms/',
      };
      expect(Util.parsePrefixes(attributes, {
        ex: 'http://example.org',
      }, false)).toEqual({
        dc: 'http://purl.org/dc/terms/',
        ex: 'http://example.org',
      });
    });

    it('should parse a tag with one prefix that overrides a parent prefix', () => {
      const attributes = {
        prefix: 'dc: http://purl.org/dc/terms/',
      };
      expect(Util.parsePrefixes(attributes, {
        dc: 'http://example.org',
      }, false)).toEqual({
        dc: 'http://purl.org/dc/terms/',
      });
    });

    it('should parse a tag with one prefix with newlines', () => {
      const attributes = {
        prefix: 'dc: http://purl.org/dc/terms/\nex: \nhttp://example.org/',
      };
      expect(Util.parsePrefixes(attributes, {}, false)).toEqual({
        dc: 'http://purl.org/dc/terms/',
        ex: 'http://example.org/',
      });
    });

    it('should not parse an xmlns attribute if xmlnsPrefixMappings is false', () => {
      const attributes = {
        'xmlns:ex': 'http://example.org/',
      };
      expect(Util.parsePrefixes(attributes, {}, false)).toEqual({});
    });

    it('should parse an xmlns attribute if xmlnsPrefixMappings is true', () => {
      const attributes = {
        'xmlns:ex': 'http://example.org/',
      };
      expect(Util.parsePrefixes(attributes, {}, true)).toEqual({
        ex: 'http://example.org/',
      });
    });

    it('should parse an xmlns attribute if xmlnsPrefixMappings is true and inherit from parent', () => {
      const attributes = {
        'xmlns:ex': 'http://example.org/',
      };
      expect(Util.parsePrefixes(attributes, { abc: 'def' }, true)).toEqual({
        abc: 'def',
        ex: 'http://example.org/',
      });
    });

    it('should parse an xmlns attribute but give @prefix preference if xmlnsPrefixMappings is true', () => {
      const attributes = {
        prefix: 'ex: http://example.org/',
        'xmlns:ex': 'http://exampleignored.org/',
      };
      expect(Util.parsePrefixes(attributes, {}, true)).toEqual({
        ex: 'http://example.org/',
      });
    });

    it('should parse an xmlns attribute but give @prefix preference and inherit if xmlnsPrefixMappings is true', () => {
      const attributes = {
        prefix: 'ex: http://example.org/',
        'xmlns:ex': 'http://exampleignored.org/',
      };
      expect(Util.parsePrefixes(attributes, { abc: 'def' }, true)).toEqual({
        abc: 'def',
        ex: 'http://example.org/',
      });
    });
  });

  describe('#expandPrefixedTerm', () => {
    it('should expand a valid prefixed term', () => {
      const activeTag: any = {
        prefixesAll: {
          dc: 'http://purl.org/dc/terms/',
        },
      };
      expect(Util.expandPrefixedTerm('dc:bla', activeTag))
        .toBe('http://purl.org/dc/terms/bla');
    });

    it('should expand a term with empty prefix', () => {
      const activeTag: any = {
        prefixesAll: {},
      };
      expect(Util.expandPrefixedTerm(':bla', activeTag))
        .toBe('http://www.w3.org/1999/xhtml/vocab#bla');
    });

    it('should expand a valid term', () => {
      const activeTag: any = {
        prefixesAll: {
          term: 'http://purl.org/dc/terms/term',
        },
      };
      expect(Util.expandPrefixedTerm('term', activeTag))
        .toBe('http://purl.org/dc/terms/term');
    });

    it('should not expand an unknown prefix', () => {
      const activeTag: any = {
        prefixesAll: {
          dc: 'http://purl.org/dc/terms/',
        },
      };
      expect(Util.expandPrefixedTerm('bla:bla', activeTag))
        .toBe('bla:bla');
    });

    it('should not expand an url', () => {
      const activeTag: any = {
        prefixesAll: {
          dc: 'http://purl.org/dc/terms/',
        },
      };
      expect(Util.expandPrefixedTerm('http://example.org/bla', activeTag))
        .toBe('http://example.org/bla');
    });

    it('should not expand a term', () => {
      const activeTag: any = {
        prefixesAll: {
          dc: 'http://purl.org/dc/terms/',
        },
      };
      expect(Util.expandPrefixedTerm('bla', activeTag)).toBe('bla');
    });

    it('should not expand an empty term', () => {
      const activeTag: any = {
        prefixesAll: {
          '': 'http://purl.org/dc/terms/',
        },
      };
      expect(Util.expandPrefixedTerm('', activeTag)).toBe('');
    });
  });

  describe('#contentTypeToProfile', () => {
    it('should return empty string for an unknown content type', () => {
      expect(Util.contentTypeToProfile('text/unknown'))
        .toBe('');
    });

    it('should return html for text/html', () => {
      expect(Util.contentTypeToProfile('text/html'))
        .toBe('html');
    });

    it('should return xhtml for application/xhtml+xml', () => {
      expect(Util.contentTypeToProfile('application/xhtml+xml'))
        .toBe('xhtml');
    });

    it('should return xml for application/xml', () => {
      expect(Util.contentTypeToProfile('application/xml'))
        .toBe('xml');
    });

    it('should return xml for text/xml', () => {
      expect(Util.contentTypeToProfile('text/xml'))
        .toBe('xml');
    });

    it('should return xml for image/svg+xml', () => {
      expect(Util.contentTypeToProfile('image/svg+xml'))
        .toBe('xml');
    });
  });

  describe('a default instance', () => {
    let util;

    beforeEach(() => {
      util = new Util(undefined, 'http://example.org/');
    });

    describe('#createIri', () => {
      it('should create relative IRIs when CURIEs are not allowed', async() => {
        const activeTag: any = {};
        await expect(util.createIri('http://ex.org/abc', activeTag, false, false, true))
          .toEqualRdfTerm(DF.namedNode('http://ex.org/abc'));
      });

      it('should create absolute IRIs when CURIEs are not allowed', async() => {
        const activeTag: any = {};
        await expect(util.createIri('abc', activeTag, false, false, true))
          .toEqualRdfTerm(DF.namedNode('http://example.org/abc'));
      });

      it('should not create invalid IRIs when CURIEs are not allowed in vocab mode', async() => {
        const activeTag: any = {};
        await expect(util.createIri('abc', activeTag, true, false, true))
          .toBeFalsy();
      });

      it('should create blank nodes if allowBlankNode is true', async() => {
        const activeTag: any = {};
        await expect(util.createIri('_:b1', activeTag, false, true, true))
          .toEqualRdfTerm(DF.blankNode('b1'));
      });

      it('should create blank nodes unless allowBlankNode is false', async() => {
        const activeTag: any = {};
        await expect(util.createIri('_:b1', activeTag, false, true, false))
          .toBeFalsy();
      });

      it('should handle prefixed IRIs', async() => {
        const activeTag: any = {
          prefixesAll: {
            ex: 'http://example.org/',
          },
        };
        await expect(util.createIri('ex:def', activeTag, false, true, true))
          .toEqualRdfTerm(DF.namedNode('http://example.org/def'));
      });

      it('should handle prefixed IRIs with unknown prefixes', async() => {
        const activeTag: any = {
          prefixesAll: {},
        };
        await expect(util.createIri('ex:def', activeTag, false, true, true))
          .toEqualRdfTerm(DF.namedNode('ex:def'));
      });

      it('should handle relative IRIs', async() => {
        const activeTag: any = {
          prefixesAll: {},
        };
        await expect(util.createIri('def', activeTag, false, true, true))
          .toEqualRdfTerm(DF.namedNode('http://example.org/def'));
      });

      it('should not handle relative IRIs in vocab mode without active vocab', async() => {
        const activeTag: any = {
          prefixesAll: {},
        };
        await expect(util.createIri('def', activeTag, true, true, true))
          .toBeFalsy();
      });

      it('should handle relative IRIs in vocab mode with active vocab', async() => {
        const activeTag: any = {
          prefixesAll: {},
          vocab: 'http://vocab.org/',
        };
        await expect(util.createIri('def', activeTag, true, true, true))
          .toEqualRdfTerm(DF.namedNode('http://vocab.org/def'));
      });

      it('should handle prefixed relative IRIs', async() => {
        const activeTag: any = {
          prefixesAll: {
            abc: 'abc/',
          },
        };
        await expect(util.createIri('abc:def', activeTag, false, true, true))
          .toEqualRdfTerm(DF.namedNode('http://example.org/abc/def'));
      });

      it('should handle explicit blank nodes', async() => {
        const activeTag: any = {};
        await expect(util.createIri('[_:b]', activeTag, false, true, true))
          .toEqual(DF.blankNode('b'));
      });

      it('should handle blank nodes with no label', async() => {
        const activeTag: any = {};
        await expect(util.createIri('_:', activeTag, false, true, true))
          .toEqual(DF.blankNode('b_identity'));
      });

      it('should handle explicit blank nodes with no label', async() => {
        const activeTag: any = {};
        await expect(util.createIri('[_:]', activeTag, false, true, true))
          .toEqual(DF.blankNode('b_identity'));
      });

      it('should handle explicit IRIs', async() => {
        const activeTag: any = {
          prefixesAll: {},
        };
        await expect(util.createIri('[http://example.org]', activeTag, false, true, true))
          .toEqual(DF.namedNode('http://example.org'));
      });

      it('should return null for invalid explicit IRIs', async() => {
        const activeTag: any = {
          prefixesAll: {},
        };
        await expect(util.createIri('[invalid]', activeTag, false, true, true))
          .toBeNull();
      });

      it('should do term expansion', async() => {
        const activeTag: any = {
          prefixesAll: {
            license: 'http://www.w3.org/1999/xhtml/vocab#license',
          },
        };
        await expect(util.createIri('license', activeTag, true, true, true))
          .toEqual(DF.namedNode('http://www.w3.org/1999/xhtml/vocab#license'));
      });

      it('should do case-insensitive term expansion', async() => {
        const activeTag: any = {
          prefixesAll: {
            license: 'http://www.w3.org/1999/xhtml/vocab#license',
          },
        };
        await expect(util.createIri('LiCeNSe', activeTag, true, true, true))
          .toEqual(DF.namedNode('http://www.w3.org/1999/xhtml/vocab#license'));
      });

      it('should make term expansion give priority to vocab', async() => {
        const activeTag: any = {
          prefixesAll: {
            license: 'http://www.w3.org/1999/xhtml/vocab#license',
          },
          vocab: 'http://vocab.org/',
        };
        await expect(util.createIri('license', activeTag, true, true, true))
          .toEqual(DF.namedNode('http://vocab.org/license'));
      });

      it('should resolve relative prefixes against baseIRI in base-mode', async() => {
        const activeTag: any = {
          prefixesAll: {
            pre: 'relative/prefix#',
          },
        };
        await expect(util.createIri('pre:suffix', activeTag, false, true, true))
          .toEqual(DF.namedNode('http://example.org/relative/prefix#suffix'));
      });

      it('should resolve relative prefixes against baseIRI in vocab-mode', async() => {
        const activeTag: any = {
          prefixesAll: {
            pre: 'relative/prefix#',
          },
        };
        await expect(util.createIri('pre:suffix', activeTag, true, true, true))
          .toEqual(DF.namedNode('http://example.org/relative/prefix#suffix'));
      });

      it('should resolve empty terms in base-mode to the baseIRI', async() => {
        const activeTag: any = {
          prefixesAll: {},
          vocab: 'http://vocab.org/',
        };
        await expect(util.createIri('', activeTag, false, true, true))
          .toEqual(DF.namedNode('http://example.org/'));
      });

      it('should resolve null terms in base-mode to the baseIRI', async() => {
        const activeTag: any = {
          prefixesAll: {},
          vocab: 'http://vocab.org/',
        };
        await expect(util.createIri(null, activeTag, false, true, true))
          .toEqual(DF.namedNode('http://example.org/'));
      });

      it('should resolve empty terms in vocab-mode to the baseIRI', async() => {
        const activeTag: any = {
          prefixesAll: {},
          vocab: 'http://vocab.org/',
        };
        await expect(util.createIri('', activeTag, true, true, true))
          .toEqual(DF.namedNode('http://vocab.org/'));
      });

      it('should resolve null terms in vocab-mode to the baseIRI', async() => {
        const activeTag: any = {
          prefixesAll: {},
          vocab: 'http://vocab.org/',
        };
        await expect(util.createIri(null, activeTag, true, true, true))
          .toEqual(DF.namedNode('http://vocab.org/'));
      });
    });

    describe('#createLiteral', () => {
      it('should create string literals', async() => {
        const activeTag: any = {};
        await expect(util.createLiteral('abc', activeTag))
          .toEqualRdfTerm(DF.literal('abc'));
      });

      it('should create datatyped literals', async() => {
        const activeTag: any = {
          datatype: DF.namedNode('http://example.org/datatype'),
        };
        await expect(util.createLiteral('abc', activeTag))
          .toEqualRdfTerm(DF.literal('abc', DF.namedNode('http://example.org/datatype')));
      });

      it('should create language literals', async() => {
        const activeTag: any = {
          language: 'en-us',
        };
        await expect(util.createLiteral('abc', activeTag))
          .toEqualRdfTerm(DF.literal('abc', 'en-us'));
      });

      it('should create case-insensitive language literals', async() => {
        const activeTag: any = {
          language: 'EN-US',
        };
        await expect(util.createLiteral('abc', activeTag))
          .toEqualRdfTerm(DF.literal('abc', 'en-us'));
      });

      it('should give preference to datatype literals over language literals', async() => {
        const activeTag: any = {
          datatype: DF.namedNode('http://example.org/datatype'),
          language: 'en-us',
        };
        await expect(util.createLiteral('abc', activeTag))
          .toEqualRdfTerm(DF.literal('abc', DF.namedNode('http://example.org/datatype')));
      });

      it('should give interpret datetimes without Z', async() => {
        const activeTag: any = {
          interpretObjectAsTime: true,
        };
        await expect(util.createLiteral('2012-03-18T00:00:00', activeTag))
          .toEqualRdfTerm(DF.literal('2012-03-18T00:00:00', DF.namedNode('http://www.w3.org/2001/XMLSchema#dateTime')));
      });

      it('should give interpret datetimes with Z', async() => {
        const activeTag: any = {
          interpretObjectAsTime: true,
        };
        await expect(util.createLiteral('2012-03-18T00:00:00Z', activeTag))
          .toEqualRdfTerm(DF.literal('2012-03-18T00:00:00Z', DF.namedNode('http://www.w3.org/2001/XMLSchema#dateTime')));
      });

      it('should give interpret datetimes with negative offset', async() => {
        const activeTag: any = {
          interpretObjectAsTime: true,
        };
        await expect(util.createLiteral('2012-03-18T00:00:00-10:00', activeTag))
          .toEqualRdfTerm(DF.literal('2012-03-18T00:00:00-10:00', DF.namedNode('http://www.w3.org/2001/XMLSchema#dateTime')));
      });

      it('should give interpret datetimes with positive offset', async() => {
        const activeTag: any = {
          interpretObjectAsTime: true,
        };
        await expect(util.createLiteral('2012-03-18T00:00:00+10:00', activeTag))
          .toEqualRdfTerm(DF.literal('2012-03-18T00:00:00+10:00', DF.namedNode('http://www.w3.org/2001/XMLSchema#dateTime')));
      });

      it('should give interpret times without Z', async() => {
        const activeTag: any = {
          interpretObjectAsTime: true,
        };
        await expect(util.createLiteral('00:00:00', activeTag))
          .toEqualRdfTerm(DF.literal('00:00:00', DF.namedNode('http://www.w3.org/2001/XMLSchema#time')));
      });

      it('should give interpret times with positive offset', async() => {
        const activeTag: any = {
          interpretObjectAsTime: true,
        };
        await expect(util.createLiteral('00:00:00+01:10', activeTag))
          .toEqualRdfTerm(DF.literal('00:00:00+01:10', DF.namedNode('http://www.w3.org/2001/XMLSchema#time')));
      });

      it('should give interpret times with negative offset', async() => {
        const activeTag: any = {
          interpretObjectAsTime: true,
        };
        await expect(util.createLiteral('00:00:00-01:10', activeTag))
          .toEqualRdfTerm(DF.literal('00:00:00-01:10', DF.namedNode('http://www.w3.org/2001/XMLSchema#time')));
      });

      it('should give interpret times with Z', async() => {
        const activeTag: any = {
          interpretObjectAsTime: true,
        };
        await expect(util.createLiteral('00:00:00Z', activeTag))
          .toEqualRdfTerm(DF.literal('00:00:00Z', DF.namedNode('http://www.w3.org/2001/XMLSchema#time')));
      });

      it('should give interpret dates', async() => {
        const activeTag: any = {
          interpretObjectAsTime: true,
        };
        await expect(util.createLiteral('2012-03-18', activeTag))
          .toEqualRdfTerm(DF.literal('2012-03-18', DF.namedNode('http://www.w3.org/2001/XMLSchema#date')));
      });

      it('should give interpret dates with Z', async() => {
        const activeTag: any = {
          interpretObjectAsTime: true,
        };
        await expect(util.createLiteral('2012-03-18Z', activeTag))
          .toEqualRdfTerm(DF.literal('2012-03-18Z', DF.namedNode('http://www.w3.org/2001/XMLSchema#date')));
      });

      it('should give interpret years', async() => {
        const activeTag: any = {
          interpretObjectAsTime: true,
        };
        await expect(util.createLiteral('2012', activeTag))
          .toEqualRdfTerm(DF.literal('2012', DF.namedNode('http://www.w3.org/2001/XMLSchema#gYear')));
      });

      it('should give interpret year-months', async() => {
        const activeTag: any = {
          interpretObjectAsTime: true,
        };
        await expect(util.createLiteral('2012-03', activeTag))
          .toEqualRdfTerm(DF.literal('2012-03', DF.namedNode('http://www.w3.org/2001/XMLSchema#gYearMonth')));
      });

      it('should give not interpret invalid dates (1)', async() => {
        const activeTag: any = {
          interpretObjectAsTime: true,
        };
        await expect(util.createLiteral(' 2012-03-12', activeTag))
          .toEqualRdfTerm(DF.literal(' 2012-03-12'));
      });

      it('should give not interpret invalid dates (2)', async() => {
        const activeTag: any = {
          interpretObjectAsTime: true,
        };
        await expect(util.createLiteral('2012-03-12 ', activeTag))
          .toEqualRdfTerm(DF.literal('2012-03-12 '));
      });
    });

    describe('#createVocabIris', () => {
      it('should handle a single IRI', async() => {
        const activeTag: any = {
          prefixesAll: {
            ex: 'http://example.org/',
          },
        };
        await expect(util.createVocabIris('ex:abc', activeTag, true, true))
          .toEqualRdfTermArray([
            DF.namedNode('http://example.org/abc'),
          ]);
      });

      it('should handle a two IRIs with whitespace', async() => {
        const activeTag: any = {
          prefixesAll: {
            ex: 'http://example.org/',
          },
        };
        await expect(util.createVocabIris('ex:abc ex:def', activeTag, true, true))
          .toEqualRdfTermArray([
            DF.namedNode('http://example.org/abc'),
            DF.namedNode('http://example.org/def'),
          ]);
      });

      it('should handle a two IRIs with tab', async() => {
        const activeTag: any = {
          prefixesAll: {
            ex: 'http://example.org/',
          },
        };
        await expect(util.createVocabIris('ex:abc\tex:def', activeTag, true, true))
          .toEqualRdfTermArray([
            DF.namedNode('http://example.org/abc'),
            DF.namedNode('http://example.org/def'),
          ]);
      });

      it('should handle a two IRIs with whitespace and tab', async() => {
        const activeTag: any = {
          prefixesAll: {
            ex: 'http://example.org/',
          },
        };
        await expect(util.createVocabIris('ex:abc \tex:def', activeTag, true, true))
          .toEqualRdfTermArray([
            DF.namedNode('http://example.org/abc'),
            DF.namedNode('http://example.org/def'),
          ]);
      });

      it('should handle a two IRIs with whitespaces and tabs', async() => {
        const activeTag: any = {
          prefixesAll: {
            ex: 'http://example.org/',
          },
        };
        await expect(util.createVocabIris('ex:abc\t    \t\t\t   ex:def', activeTag, true, true))
          .toEqualRdfTermArray([
            DF.namedNode('http://example.org/abc'),
            DF.namedNode('http://example.org/def'),
          ]);
      });

      it('should handle a two IRIs with whitespaces in prefix and suffix', async() => {
        const activeTag: any = {
          prefixesAll: {
            ex: 'http://example.org/',
          },
        };
        await expect(util.createVocabIris('  \t\t  ex:abc ex:def  \t   \t', activeTag, true, true))
          .toEqualRdfTermArray([
            DF.namedNode('http://example.org/abc'),
            DF.namedNode('http://example.org/def'),
          ]);
      });

      it('should handle a two IRIs with newline', async() => {
        const activeTag: any = {
          prefixesAll: {
            ex: 'http://example.org/',
          },
        };
        await expect(util.createVocabIris('ex:abc\nex:def', activeTag, true, true))
          .toEqualRdfTermArray([
            DF.namedNode('http://example.org/abc'),
            DF.namedNode('http://example.org/def'),
          ]);
      });

      it('should create an empty list for an empty string', async() => {
        util.vocab = 'http://vocab.org/';
        const activeTag: any = {
          prefixesAll: {
            ex: 'http://example.org/',
          },
        };
        await expect(util.createVocabIris('', activeTag, true, true))
          .toEqualRdfTermArray([]);
      });

      it('should handle terms when allowTerms is true', async() => {
        const activeTag: any = {
          prefixesAll: {
            termA: 'http://example.org/A',
            termB: 'http://example.org/B',
          },
          vocab: 'http://vocab.org/',
        };
        await expect(util.createVocabIris('termA termB', activeTag, true, true))
          .toEqualRdfTermArray([
            DF.namedNode('http://vocab.org/termA'),
            DF.namedNode('http://vocab.org/termB'),
          ]);
      });

      it('should ignore terms when allowTerms is false', async() => {
        const activeTag: any = {
          prefixesAll: {
            termA: 'http://example.org/A',
            termB: 'http://example.org/B',
          },
          vocab: 'http://vocab.org/',
        };
        await expect(util.createVocabIris('termA termB', activeTag, false, true))
          .toEqualRdfTermArray([]);
      });
    });

    describe('#createBlankNode', () => {
      it('should create a blank node', async() => {
        await expect(util.createBlankNode().termType).toBe('BlankNode');
      });

      it('should create a blank node when a blank node factory is set', async() => {
        util.blankNodeFactory = () => 'bla';
        await expect(util.createBlankNode()).toBe('bla');
      });
    });

    describe('#getResourceOrBaseIri', () => {
      it('should return the baseIRI for true', async() => {
        const activeTag: any = {
          localBaseIRI: DF.namedNode('http://base.org/'),
        };
        await expect(util.getResourceOrBaseIri(true, activeTag))
          .toEqualRdfTerm(DF.namedNode('http://base.org/'));
      });

      it('should return the term otherwise', async() => {
        const activeTag: any = {
          localBaseIRI: DF.namedNode('http://base.org/'),
        };
        await expect(util.getResourceOrBaseIri(DF.namedNode('http://term.org/'), activeTag))
          .toEqualRdfTerm(DF.namedNode('http://term.org/'));
      });
    });

    describe('#getBaseIRI', () => {
      it('should return the baseIRI without hash', async() => {
        await expect(util.getBaseIRI('http://base.org/'))
          .toEqualRdfTerm(DF.namedNode('http://base.org/'));
      });

      it('should return the baseIRI with hash', async() => {
        await expect(util.getBaseIRI('http://base.org/#hash'))
          .toEqualRdfTerm(DF.namedNode('http://base.org/'));
      });

      it('should return a relative baseIRI', async() => {
        util.baseIRI = DF.namedNode('http://example.org/');
        await expect(util.getBaseIRI('abc'))
          .toEqualRdfTerm(DF.namedNode('http://example.org/abc'));
      });
    });
  });
});
