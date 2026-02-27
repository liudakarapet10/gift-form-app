export type Products = {
  id: string;
  title: string;
  handle: string;
  media: {
    nodes: Array<{
      alt: string | null;
      mediaContentType: string;
      image?: {
        url: string;
      };
    }>;
  };
  status: string;
  totalInventory: number;
};

export type GetProductsResponse = {
  data?: {
    products?: {
      nodes?: Products[];
      pageInfo?: {
        hasNextPage: boolean;
        endCursor?: string;
        hasPreviousPage: boolean;
        startCursor?: string;
      };
    };
  };
  errors?: Array<{ message: string }>;
};