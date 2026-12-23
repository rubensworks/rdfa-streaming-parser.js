import type * as RDF from '@rdfjs/types';
import { DataFactory } from 'rdf-data-factory';
import { resolve } from 'relative-to-absolute-iri';
import type { IActiveTag } from './IActiveTag';
import type { RdfaProfile } from './RdfaProfile';
import { RDFA_CONTENTTYPES } from './RdfaProfile';

/**
 * A collection of utility functions.
 */
export class Util {
  public static readonly RDF = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#';
  public static readonly XSD = 'http://www.w3.org/2001/XMLSchema#';
  public static readonly RDFA = 'http://www.w3.org/ns/rdfa#';

  // The last alternative consumes words without a colon at once, which keeps matching linear
  private static readonly PREFIX_REGEX: RegExp = /([^\s:]+)?:\s*(\S+)?|[^\s:]+/gu;
  private static readonly TIME_REGEXES: { regex: RegExp; type: string }[] = [
    {
      regex: /^-?P(\d+Y)?(\d+M)?(\d+D)?(T(\d+H)?(\d+M)?(\d+(\.\d)?S)?)?$/u,
      type: 'duration',
    },
    {
      regex: /^\d+-\d\d-\d\dT\d\d:\d\d:\d\d((Z?)|([+-]\d\d:\d\d))$/u,
      type: 'dateTime',
    },
    { regex: /^\d+-\d\d-\d\dZ?$/u, type: 'date' },
    { regex: /^\d\d:\d\d:\d\d((Z?)|([+-]\d\d:\d\d))$/u, type: 'time' },
    { regex: /^\d+-\d\d$/u, type: 'gYearMonth' },
    { regex: /^\d+$/u, type: 'gYear' },
  ];

  private static readonly IRI_REGEX: RegExp = /^([A-Za-z][\d+-.A-Za-z]*|_):[^ "<>[\\\]`{|}]*$/u;

  public readonly dataFactory: RDF.DataFactory;
  public baseIRI: RDF.NamedNode;
  public blankNodeFactory: (() => RDF.BlankNode) | undefined;
  private readonly baseIRIDocument: RDF.NamedNode;

  public constructor(dataFactory: RDF.DataFactory | undefined, baseIRI: string | undefined) {
    this.dataFactory = dataFactory || new DataFactory();
    this.baseIRI = this.dataFactory.namedNode(baseIRI || '');
    this.baseIRIDocument = this.baseIRI;
  }

  /**
   * Retrieve the prefixes of the current tag's attributes.
   * @param {{[p: string]: string}} attributes A tag's attributes.
   * @param {{[p: string]: string}} parentPrefixes The prefixes from the parent tag.
   * @param {boolean} xmlnsPrefixMappings If prefixes should be extracted from xmlnsPrefixMappings.
   * @return {{[p: string]: string}} The new prefixes.
   */
  public static parsePrefixes(
    attributes: Record<string, string>,
    parentPrefixes: Record<string, string>,
    xmlnsPrefixMappings: boolean,
  ): Record<string, string> {
    const additionalPrefixes: Record<string, string> = {};
    if (xmlnsPrefixMappings) {
      for (const attribute in attributes) {
        if (attribute.startsWith('xmlns')) {
          additionalPrefixes[attribute.slice(6)] = attributes[attribute];
        }
      }
    }

    if (attributes.prefix || Object.keys(additionalPrefixes).length > 0) {
      const prefixes: Record<string, string> = { ...parentPrefixes, ...additionalPrefixes };

      if (attributes.prefix) {
        let prefixMatch: RegExpExecArray | null;
        // eslint-disable-next-line no-cond-assign
        while ((prefixMatch = Util.PREFIX_REGEX.exec(attributes.prefix)) !== null) {
          if (prefixMatch[1]) {
            prefixes[prefixMatch[1]] = prefixMatch[2];
          }
        }
      }

      return prefixes;
    }
    return parentPrefixes;
  }

  /**
   * Expand the given term value based on the given prefixes.
   * @param {string} term A term value.
   * @param {IActiveTag} activeTag The active tag containing prefix mappings.
   * @return {string} An expanded URL, or the term as-is.
   */
  public static expandPrefixedTerm(term: string, activeTag: IActiveTag): string {
    // Check if the term is prefixed
    const colonIndex: number = term.indexOf(':');
    let prefix: string | undefined;
    let local: string | undefined;
    if (colonIndex >= 0) {
      prefix = term.slice(0, Math.max(0, colonIndex));
      local = term.slice(colonIndex + 1);
    }

    // Expand default namespace
    if (prefix === '') {
      return `http://www.w3.org/1999/xhtml/vocab#${local}`;
    }

    // Try to expand the prefix
    if (prefix) {
      const prefixElement = activeTag.prefixesAll[prefix];
      if (prefixElement) {
        return prefixElement + local;
      }
    }

    // Try to expand the term
    if (term) {
      const expandedTerm = activeTag.prefixesAll[term.toLocaleLowerCase()];
      if (expandedTerm) {
        return expandedTerm;
      }
    }

    return term;
  }

  /**
   * Check if the given IRI is valid.
   * @param {string} iri A potential IRI.
   * @return {boolean} If the given IRI is valid.
   */
  public static isValidIri(iri: string): boolean {
    return Util.IRI_REGEX.test(iri);
  }

  /**
   * Determine the RDFa profile from the given content type.
   * Defaults to the default RDFa profile (all features enabled) for unknown content types.
   * @param {string} contentType A content type.
   * @returns {RdfaProfile} An RDFa profile.
   */
  public static contentTypeToProfile(contentType: string): RdfaProfile {
    return RDFA_CONTENTTYPES[contentType] || '';
  }

  /**
   * Get the base IRI.
   * @param {string} baseIriValue A base IRI value.
   * @return A base IRI named node.
   */
  public getBaseIRI(baseIriValue: string): RDF.NamedNode {
    let href: string = baseIriValue;
    const fragmentIndex = href.indexOf('#');
    if (fragmentIndex >= 0) {
      href = href.slice(0, Math.max(0, fragmentIndex));
    }
    return this.dataFactory.namedNode(resolve(href, this.baseIRI.value));
  }

  /**
   * If the term is a boolean, return the baseIRI, otherwise return the term as-is.
   * @param {Term | boolean} term A term or boolean, where the boolean indicates the baseIRI.
   * @param {IActiveTag} activeTag An active tag.
   * @returns {Term} A term.
   */
  public getResourceOrBaseIri(term: RDF.Term | boolean, activeTag: IActiveTag): RDF.NamedNode {
    return term === true ? this.getBaseIriTerm(activeTag) : <RDF.NamedNode> term;
  }

  /**
   * Get the active base IRI as an RDF term.
   * @param {IActiveTag} activeTag The active tag.
   * @return {NamedNode} The base IRI term.
   */
  public getBaseIriTerm(activeTag: IActiveTag): RDF.NamedNode {
    return activeTag.localBaseIRI || this.baseIRI;
  }

  /**
   * Create vocab terms for the given terms attribute.
   * @param {string} terms An attribute value.
   * @param {IActiveTag} activeTag The current active tag.
   * @param {boolean} allowTerms If terms are allowed (strings without ':')
   * @param {boolean} allowBlankNode If blank nodes are allowed.
   * @return {Term[]} The IRI terms.
   */
  public createVocabIris<TB extends boolean>(terms: string, activeTag: IActiveTag, allowTerms: boolean,
    allowBlankNode: TB): TB extends true
    ? (RDF.BlankNode | RDF.NamedNode)[] : RDF.NamedNode[];
  public createVocabIris(
    terms: string,
    activeTag: IActiveTag,
    allowTerms: boolean,
    allowBlankNode: boolean,
  ): (RDF.NamedNode | RDF.BlankNode)[] {
    return terms.split(/\s+/u)
      .filter(term => term && (allowTerms || term.includes(':')))
      .map(property => this.createIri(property, activeTag, true, true, allowBlankNode))
      .filter(term => term !== null);
  }

  /**
   * Create a new literal node.
   * @param {string} literal The literal value.
   * @param {IActiveTag} activeTag The current active tag.
   * @return {Literal} A new literal node.
   */
  public createLiteral(literal: string, activeTag: IActiveTag): RDF.Literal {
    if (activeTag.interpretObjectAsTime && !activeTag.datatype) {
      for (const entry of Util.TIME_REGEXES) {
        if (entry.regex.test(literal)) {
          activeTag.datatype = this.dataFactory.namedNode(Util.XSD + entry.type);
          break;
        }
      }
    }
    return this.dataFactory.literal(literal, activeTag.datatype || activeTag.language?.toLowerCase());
  }

  /**
   * Create a blank node.
   * @returns {BlankNode} A new blank node.
   */
  public createBlankNode(): RDF.BlankNode {
    if (this.blankNodeFactory) {
      return this.blankNodeFactory();
    }
    return this.dataFactory.blankNode();
  }

  /**
   * Create a named node for the given term.
   * This will take care of prefix detection.
   * @param {string} term A term string (CURIE or IRI, aka safe-CURIE in RDFa spec).
   * @param {IActiveTag} activeTag The current active tag.
   * @param {boolean} vocab If creating an IRI in vocab-mode (based on vocab IRI),
   *                        or in base-mode (based on base IRI).
   * @param {boolean} allowSafeCurie If safe CURIEs are allowed
   *                                 (invalid CURIEs between square brackets will return null)
   *                                 Otherwise, only IRIs are allowed.
   * @param {boolean} allowBlankNode If blank nodes are allowed. Otherwise null will be returned.
   * @return {Term} An RDF term or null.
   */
  public createIri<TB extends boolean>(
    term: string,
    activeTag: IActiveTag,
    vocab: boolean,
    allowSafeCurie: boolean,
    allowBlankNode: TB,
  ): TB extends true ? (RDF.NamedNode | RDF.BlankNode) : RDF.NamedNode;
  public createIri<TB extends boolean>(
    term: string,
    activeTag: IActiveTag,
    vocab: boolean,
    allowSafeCurie: boolean,
    allowBlankNode: TB,
  ): RDF.NamedNode | RDF.BlankNode | null {
    term = term || '';

    if (!allowSafeCurie) {
      if (!vocab) {
        term = resolve(term, this.getBaseIriTerm(activeTag).value);
      }
      if (!Util.isValidIri(term)) {
        return null;
      }
      return this.dataFactory.namedNode(term);
    }

    // Handle strict CURIEs
    if (term.length > 0 && term.startsWith('[') && term.at(-1) === ']') {
      term = term.slice(1, 1 + term.length - 2);

      // Strict CURIEs MUST have a prefix separator
      if (!term.includes(':')) {
        return null;
      }
    }

    // Handle blank nodes
    if (term.startsWith('_:')) {
      return allowBlankNode ? this.dataFactory.blankNode(term.slice(2) || 'b_identity') : null;
    }

    // Handle vocab IRIs
    if (vocab && activeTag.vocab && !term.includes(':')) {
      return this.dataFactory.namedNode(activeTag.vocab + term);
    }

    // Handle prefixed IRIs
    let iri: string = Util.expandPrefixedTerm(term, activeTag);
    // Resolve against baseIRI if in base-mode, or if the term was a prefixed relative IRI
    if (!vocab) {
      iri = resolve(iri, this.getBaseIriTerm(activeTag).value);
    } else if (term !== iri) {
      iri = resolve(iri, this.baseIRIDocument.value);
    }
    if (!Util.isValidIri(iri)) {
      return null;
    }
    return this.dataFactory.namedNode(iri);
  }
}
