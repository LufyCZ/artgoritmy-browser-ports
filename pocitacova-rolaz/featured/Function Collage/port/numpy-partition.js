// Scalar introselect ordering from NumPy 2.4.1 (npysort/selection.cpp).
// Copyright (c) 2005-2025, NumPy Developers. See licenses/NumPy.txt.
// Sort indices for both forms so the same swaps also describe argpartition.
export function partitionOrder(order, positions, compare, inexact) {
    const less = (a,b) => compare(order[a],order[b]) < 0;
    const swap = (a,b) => { [order[a],order[b]] = [order[b],order[a]]; };
    const exchange = (a,b) => { if (less(b,a)) swap(a,b); };
    function medianFive(i) {
        exchange(i,i+1);
        exchange(i+3,i+4);
        exchange(i,i+3);
        exchange(i+1,i+4);
        exchange(i+1,i+2);
        if (!less(i+3,i+2)) return i+2;
        return less(i+3,i+1) ? i+1 : i+3;
    }
    function select(start,end,kth,pivots) {
        const remember = pivot => {
            if (!pivots || pivot<kth) return;
            if (pivots.length<50) pivots.push(pivot);
            else if (pivot===kth) pivots[49]=pivot;
        };
        let low=start,high=end;
        while (pivots?.length) {
            const pivot=pivots.at(-1);
            if (pivot===kth) return;
            if (pivot>kth) { high=pivot-1; break; }
            low=pivot+1;
            pivots.pop();
        }
        if (kth-low<3) {
            for (let i=low;i<=kth;i++) {
                let min=i;
                for (let j=i+1;j<=high;j++) if (less(j,min)) min=j;
                swap(i,min);
            }
            remember(kth);
            return;
        }
        if (inexact && kth===end) {
            let max=low;
            for (let i=low+1;i<=end;i++) if (!less(i,max)) max=i;
            swap(kth,max);
            return;
        }
        let depth=2*Math.floor(Math.log2(end-start+1));
        while (high-low>=2) {
            let i=low+1,j=high;
            if (depth>0 || j-i<5) {
                const mid=low+Math.floor((high-low)/2);
                exchange(mid,high);
                exchange(low,high);
                exchange(mid,low);
                swap(mid,i);
            } else {
                const count=Math.floor((j-i)/5);
                for (let g=0;g<count;g++) swap(i+g,medianFive(i+5*g));
                const median=i+Math.floor(count/2);
                if (count>2) select(i,i+count-1,median,null);
                swap(low,median);
                i--;
                j++;
            }
            depth--;
            const pivot=order[low];
            for (;;) {
                do { i++; } while (compare(order[i],pivot)<0);
                do { j--; } while (compare(pivot,order[j])<0);
                if (i>j) break;
                swap(i,j);
            }
            swap(low,j);
            if (j!==kth) remember(j);
            if (j>=kth) high=j-1;
            if (j<=kth) low=i;
        }
        if (high===low+1) exchange(low,high);
        remember(kth);
    }
    const pivots=[];
    for (const kth of positions) select(0,order.length-1,kth,pivots);
}
