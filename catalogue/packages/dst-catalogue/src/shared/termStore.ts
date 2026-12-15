import { SPHttpClient } from '@microsoft/sp-http';
import { isGuid } from './browse';

export interface ITermOption {
  label: string;
  value: string;
}

interface ITerm {
  Id: string;
  Name: string;
  IsDeprecated?: boolean;
  IsAvailableForTagging?: boolean;
  TermsCount?: number;
}

interface IClientServiceResult {
  ErrorInfo?: { ErrorMessage?: string };
  _ObjectType_?: string;
  _Child_Items_?: ITerm[];
}

function termGuid(value: string): string | undefined {
  // CSOM serializes GUIDs as /Guid(...)/, unlike the plain strings in REST.
  const guid = value?.trim().replace(/^\/Guid\(([^)]+)\)\/$/i, '$1').replace(/^\{|\}$/g, '');
  return guid && isGuid(guid) ? guid.toLowerCase() : undefined;
}

async function readTerms(client: SPHttpClient, webUrl: string, id: string, source: 'set' | 'term'): Promise<ITerm[] | undefined> {
  // Use the same site taxonomy session as the HealthBC PnP Search taxonomy service.
  const request = `<Request xmlns="http://schemas.microsoft.com/sharepoint/clientquery/2009"
      SchemaVersion="15.0.0.0" LibraryVersion="16.0.0.0" ApplicationName="DSTCatalogueBrowse">
    <Actions>
      <ObjectPath Id="1" ObjectPathId="0"/>
      <ObjectPath Id="3" ObjectPathId="2"/>
      <ObjectPath Id="5" ObjectPathId="4"/>
      <ObjectPath Id="7" ObjectPathId="6"/>
      <Query Id="8" ObjectPathId="6">
        <Query SelectAllProperties="false"><Properties/></Query>
        <ChildItemQuery SelectAllProperties="false"><Properties>
          <Property Name="Id" ScalarProperty="true"/>
          <Property Name="Name" ScalarProperty="true"/>
          <Property Name="IsDeprecated" ScalarProperty="true"/>
          <Property Name="IsAvailableForTagging" ScalarProperty="true"/>
          <Property Name="TermsCount" ScalarProperty="true"/>
        </Properties></ChildItemQuery>
      </Query>
    </Actions>
    <ObjectPaths>
      <StaticMethod Id="0" Name="GetTaxonomySession" TypeId="{981cbc68-9edc-4f8d-872f-71146fcbb84f}"/>
      <Method Id="2" ParentId="0" Name="GetDefaultSiteCollectionTermStore"/>
      <Method Id="4" ParentId="2" Name="${source === 'set' ? 'GetTermSet' : 'GetTerm'}">
        <Parameters><Parameter Type="String">${id}</Parameter></Parameters>
      </Method>
      ${source === 'set' ? '<Method Id="6" ParentId="4" Name="GetAllTerms"/>' : '<Property Id="6" ParentId="4" Name="Terms"/>'}
    </ObjectPaths>
  </Request>`;
  const response = await client.post(`${webUrl}/_vti_bin/client.svc/ProcessQuery`, SPHttpClient.configurations.v1, {
    headers: { accept: 'application/json;odata.metadata=none', 'content-type': 'application/xml' },
    body: request
  });
  if (!response.ok) throw new Error(`SharePoint could not read the term set (HTTP ${response.status}).`);
  const data: IClientServiceResult[] = await response.json();
  if (!Array.isArray(data)) throw new Error('SharePoint did not return the term set.');
  const error = data.find(item => item?.ErrorInfo)?.ErrorInfo;
  if (error) return undefined;
  const collection = data.find(item => item?._ObjectType_ === 'SP.Taxonomy.TermCollection');
  if (!collection?._Child_Items_) return undefined;
  const terms = collection._Child_Items_.map(term => ({ ...term, Id: termGuid(term.Id) || '' }));
  if (terms.some(term => !term.Id)) {
    throw new Error('SharePoint returned a term with an unreadable ID. Try loading the choices again.');
  }
  return terms;
}

export async function loadTermOptions(client: SPHttpClient, webUrl: string, setId: string): Promise<ITermOption[]> {
  const id = setId.trim().replace(/^\{|\}$/g, '');
  if (!isGuid(id)) throw new Error('Enter a valid term set or parent term ID.');
  const setTerms = await readTerms(client, webUrl, id, 'set');
  const terms = setTerms || await readTerms(client, webUrl, id, 'term');
  if (!terms) throw new Error('SharePoint could not open this term set or parent term. Check the ID and reader access in this tenant.');
  const visited = new Set<string>([id.toLowerCase()]);
  if (!setTerms) {
    const parents = terms.filter(term => term.TermsCount && isGuid(term.Id));
    while (parents.length) {
      const parent = parents.shift() as ITerm;
      const parentId = parent.Id.toLowerCase();
      if (visited.has(parentId)) continue;
      visited.add(parentId);
      const children = await readTerms(client, webUrl, parentId, 'term');
      if (!children) throw new Error('SharePoint could not read the child terms.');
      terms.push(...children);
      parents.push(...children.filter(term => term.TermsCount && isGuid(term.Id)));
    }
  }
  const options = new Map<string, ITermOption>();
  terms.forEach(term => {
    const label = term.Name?.trim();
    if (label && isGuid(term.Id) && !term.IsDeprecated && term.IsAvailableForTagging !== false) {
      options.set(term.Id.toLowerCase(), { label, value: term.Id });
    }
  });
  return Array.from(options.values()).sort((left, right) => left.label.localeCompare(right.label));
}
