import { useEffect, useState } from 'react';
import { supabase } from './supabase';

function useProductRatingSummary(productIds, refreshKey = 0) {
  const productIdsKey = [...new Set((productIds || []).filter(Boolean))].join(',');
  const [summaries, setSummaries] = useState({});
  const [loading, setLoading] = useState(Boolean(productIdsKey));
  const [error, setError] = useState('');

  useEffect(() => {
    let isActive = true;
    const ids = productIdsKey ? productIdsKey.split(',') : [];

    if (ids.length === 0) {
      return () => { isActive = false; };
    }

    async function loadSummaries() {
      setLoading(true);
      setError('');
      const { data, error: queryError } = await supabase
        .from('product_rating_summary')
        .select('product_id, average_rating, review_count')
        .in('product_id', ids);

      if (!isActive) return;
      if (queryError) {
        setSummaries({});
        setError('Product ratings could not be loaded.');
      } else {
        setSummaries(Object.fromEntries(
          (data || []).map((summary) => [summary.product_id, summary])
        ));
      }
      setLoading(false);
    }

    loadSummaries();
    return () => { isActive = false; };
  }, [productIdsKey, refreshKey]);

  if (!productIdsKey) return { summaries: {}, loading: false, error: '' };
  return { summaries, loading, error };
}

export default useProductRatingSummary;
