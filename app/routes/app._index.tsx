import type {
  ActionFunctionArgs,
  HeadersFunction,
  LoaderFunctionArgs,
} from "react-router";
import { useLoaderData, Link, useSearchParams } from "react-router";
import { authenticate } from "../shopify.server";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { GetProductsResponse, Products } from "./types/product";
import { useMemo } from "react";


export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { admin } = await authenticate.admin(request);

  const url = new URL(request.url);
  const cursor = url.searchParams.get("cursor");
  const direction = url.searchParams.get("rel") || "next";
  const sort = url.searchParams.get("sort") || "TITLE";
  const reverse = url.searchParams.get("reverse") === "true";

  const response = await admin.graphql(
    `#graphql
      query GetProducts($first: Int, $last: Int, $after: String, $before: String, $sortKey: ProductSortKeys, $reverse: Boolean) {
        products(first: $first, last: $last, after: $after, before: $before, sortKey: $sortKey, reverse: $reverse) {
          nodes {
            id
            title
            handle
            media(first: 1) {
              nodes {
                alt
                mediaContentType
                ... on MediaImage {
                  image {
                    url
                  }
                }
              }
            }
            status
            totalInventory
          }
          pageInfo {
            hasNextPage
            hasPreviousPage
            endCursor
            startCursor
          }
        }
      }
    `,
    {
      variables: {
        first: direction === "next" ? 5 : null,
        last: direction === "previous" ? 5 : null,
        after: direction === "next" ? cursor : null,
        before: direction === "previous" ? cursor : null,
        sortKey: sort as any,
        reverse
      },
    },
  );

  const responseJson = (await response.json()) as GetProductsResponse;

  if (responseJson.errors?.length) {
    throw new Response("Failed to load products", { status: 500 });
  }

  const products: Products[] = responseJson.data?.products?.nodes ?? [];
  const pageInfo = responseJson.data?.products?.pageInfo;

  return { products, pageInfo };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { admin } = await authenticate.admin(request);
};

export default function Index() {
  const { products, pageInfo } = useLoaderData<typeof loader>();
  const [searchParams] = useSearchParams();
  const sort = searchParams.get("sort") || "TITLE";
  const reverse = searchParams.get("reverse") === "true";

  const sortParams = `sort=${sort}&reverse=${reverse}`;

  const pagination = useMemo(() => {
    if (!pageInfo) {
      return {
        previous: { disabled: true, link: "" },
        next: { disabled: true, link: "" },
      };
    }

    const { hasNextPage, hasPreviousPage, startCursor, endCursor } = pageInfo;

    return {
      previous: {
        disabled: !hasPreviousPage || !startCursor,
        link: `?rel=previous&cursor=${startCursor}&${sortParams}`,
      },
      next: {
        disabled: !hasNextPage || !endCursor,
        link: `?rel=next&cursor=${endCursor}&${sortParams}`,
      },
    };
  }, [pageInfo]);

  return (
    <s-page heading="Products" inlineSize="base">
      <s-section padding="none" accessibilityLabel="Products table section">
        <s-table>
          <s-grid slot="filters" gap="small-200" gridTemplateColumns="1fr auto">
            <s-text-field
              label="Search products"
              labelAccessibilityVisibility="exclusive"
              icon="search"
              placeholder="Searching all products"
            />
            <s-button
              icon="sort"
              variant="secondary"
              accessibilityLabel="Sort"
              interestFor="sort-tooltip"
              commandFor="sort-actions"
            />
            <s-tooltip id="sort-tooltip">
              <s-text>Sort</s-text>
            </s-tooltip>
            <s-popover id="sort-actions">
              <s-stack gap="none">
                <s-box padding="small">
                  <s-stack gap="small" direction="block">
                    <Link to="?sort=TITLE&reverse=false">
                      <s-button variant={sort === "TITLE" && !reverse ? "primary" : "secondary"}>
                        A-Z
                      </s-button>
                    </Link>
                    <Link to="?sort=TITLE&reverse=true">
                      <s-button variant={sort === "TITLE" && reverse ? "primary" : "secondary"}>
                        Z-A.  
                      </s-button>
                    </Link>
                    <Link to="?sort=INVENTORY_TOTAL&reverse=true">
                      <s-button variant={sort === "INVENTORY_TOTAL" && reverse ? "primary" : "secondary"}>
                        Inventory high to low
                      </s-button>
                    </Link>
                    <Link to="?sort=INVENTORY_TOTAL&reverse=false">
                      <s-button variant={sort === "INVENTORY_TOTAL" && !reverse ? "primary" : "secondary"}>
                        Inventory low to high
                      </s-button>
                    </Link>
                  </s-stack>
                </s-box>
              </s-stack>
            </s-popover>
          </s-grid>
          <s-table-header-row>
            <s-table-header listSlot="primary">Product</s-table-header>
            <s-table-header listSlot="primary">Inventory</s-table-header>
            <s-table-header listSlot="secondary">Status</s-table-header>
          </s-table-header-row>
          <s-table-body>
            {products.map((product) => (
              <s-table-row key={product.id} clickDelegate={`product-checkbox-${product.id}`}>
                <s-table-cell>
                  <s-stack direction="inline" gap="small" alignItems="center">
                    <s-checkbox id={`product-checkbox-${product.id}`} />
                    <s-clickable
                      href={`/app/products/${product.handle}`}
                      accessibilityLabel={`${product.title} thumbnail`}
                      border="base"
                      borderRadius="base"
                      overflow="hidden"
                      inlineSize="40px"
                      blockSize="40px"
                    >
                      <s-image
                        objectFit="cover"
                        src={product.media?.nodes?.[0]?.image?.url ?? "https://picsum.photos/id/29/80/80"}
                      />
                    </s-clickable>
                    <s-link href={`/app/products/${product.handle}`}>{product.title}</s-link>
                  </s-stack>
                </s-table-cell>
                <s-table-cell>{product.totalInventory}</s-table-cell>
                <s-table-cell>
                  <s-badge color="base" tone={product.status === "ACTIVE" ? "success" : "neutral"}>
                    {product.status}
                  </s-badge>
                </s-table-cell>
              </s-table-row>
            ))}
          </s-table-body>
        </s-table>
        <s-stack gap="small" direction="inline" alignItems="center" padding="base">
          {!pagination.previous.disabled ? (
            <Link to={pagination.previous.link}>
              <s-button>Previous</s-button>
            </Link>
          ) : (
            <s-button disabled>Previous</s-button>
          )}
          {!pagination.next.disabled ? (
            <Link to={pagination.next.link}>
              <s-button>Next</s-button>
            </Link>
          ) : (
            <s-button disabled>Next</s-button>
          )}
        </s-stack>
      </s-section>
    </s-page>
  );
}


export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
